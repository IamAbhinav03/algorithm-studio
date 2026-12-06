"""Private PDF storage. The API authorises each file before calling this adapter."""

import logging
import os
from functools import lru_cache
from pathlib import Path

from azure.core.exceptions import AzureError, ResourceNotFoundError
from azure.identity import ManagedIdentityCredential
from azure.storage.blob import ContainerClient, ContentSettings
from fastapi import HTTPException
from fastapi.responses import FileResponse, Response

logger = logging.getLogger(__name__)
PDF_NAME = 'Practice notes.pdf'


@lru_cache(maxsize=1)
def _container(account: str, container: str) -> ContainerClient:
    return ContainerClient(f'https://{account}.blob.core.windows.net', container,
                           credential=ManagedIdentityCredential())


def _blob(key: str):
    account = os.getenv('STUDIO_BLOB_ACCOUNT')
    if account:
        container = os.getenv('STUDIO_BLOB_CONTAINER')
        if not container:
            raise HTTPException(503, 'Resource storage is not configured')
        return _container(account, container).get_blob_client(key)
    return None


def _local_file(key: str) -> Path:
    location = os.getenv('STUDIO_RESOURCE_DIR')
    if not location:
        raise HTTPException(503, 'Resource storage is not configured')
    directory = Path(location).resolve()
    directory.mkdir(parents=True, exist_ok=True)
    return directory / key


def save_pdf(key: str, data: bytes) -> None:
    blob = _blob(key)
    try:
        if blob is not None:
            blob.upload_blob(data, overwrite=False,
                             content_settings=ContentSettings(content_type='application/pdf'))
        else:
            with _local_file(key).open('xb') as file:
                file.write(data)
    except (AzureError, OSError) as exc:
        logger.warning('PDF storage write failed (%s)', type(exc).__name__)
        raise HTTPException(503, 'Resource storage unavailable') from None


def delete_pdf(key: str) -> None:
    try:
        blob = _blob(key)
        if blob is not None:
            blob.delete_blob()
        else:
            _local_file(key).unlink(missing_ok=True)
    except ResourceNotFoundError:
        pass
    except (AzureError, HTTPException, OSError) as exc:
        logger.error('Could not remove PDF %s (%s)', key, type(exc).__name__)


def download_pdf(key: str) -> Response:
    blob = _blob(key)
    headers = {'X-Content-Type-Options': 'nosniff'}
    if blob is None:
        path = _local_file(key)
        if not path.is_file():
            raise HTTPException(404, 'Resource file missing')
        return FileResponse(path, media_type='application/pdf', filename=PDF_NAME, headers=headers)
    try:
        data = blob.download_blob().readall()
    except ResourceNotFoundError:
        raise HTTPException(404, 'Resource file missing') from None
    except AzureError as exc:
        logger.warning('PDF storage read failed (%s)', type(exc).__name__)
        raise HTTPException(503, 'Resource storage unavailable') from None
    headers['Content-Disposition'] = f'attachment; filename="{PDF_NAME}"'
    return Response(data, media_type='application/pdf', headers=headers)
