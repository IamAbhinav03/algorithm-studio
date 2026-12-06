from fastapi import HTTPException
import pytest

from app import resource_files


def test_private_blob_adapter_uses_configured_container(monkeypatch):
    class Blob:
        def __init__(self):
            self.data = None

        def upload_blob(self, data, *, overwrite, content_settings):
            assert not overwrite
            assert content_settings.content_type == 'application/pdf'
            self.data = data

        def download_blob(self):
            if self.data is None:
                raise resource_files.ResourceNotFoundError()
            return self

        def readall(self):
            return self.data

        def delete_blob(self):
            self.data = None

    blob = Blob()

    class Container:
        def get_blob_client(self, key):
            assert key == 'pdf-id'
            return blob

    def container_for(account, container):
        assert (account, container) == ('storage-account', 'practice-pdfs')
        return Container()

    monkeypatch.setenv('STUDIO_BLOB_ACCOUNT', 'storage-account')
    monkeypatch.setenv('STUDIO_BLOB_CONTAINER', 'practice-pdfs')
    monkeypatch.setattr(resource_files, '_container', container_for)

    resource_files.save_pdf('pdf-id', b'%PDF-sample %%EOF')
    response = resource_files.download_pdf('pdf-id')
    assert response.body == b'%PDF-sample %%EOF'
    assert response.headers['content-disposition'].startswith('attachment;')
    resource_files.delete_pdf('pdf-id')
    with pytest.raises(HTTPException) as missing:
        resource_files.download_pdf('pdf-id')
    assert missing.value.status_code == 404
