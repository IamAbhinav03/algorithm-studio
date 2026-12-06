# Application containers

```mermaid
C4Container
    title Algorithm Studio containers
    Person(learner, "Visitor or signed-in user", "Uses the public site")
    System_Ext(google, "Google Workspace", "OIDC identity provider")
    System_Boundary(studio, "Algorithm Studio") {
        Container(browser, "Browser application", "React and TypeScript", "Lessons, workers, replay and practice forms")
        Container(api, "Web application and API", "FastAPI on App Service", "Serves assets and enforces practice permissions")
        ContainerDb(pg, "Practice database", "PostgreSQL", "Roles, sessions, challenges and attempts")
        ContainerDb(blob, "PDF container", "Azure Blob Storage", "Stores attachment bytes")
        ContainerDb(vault, "Secret store", "Azure Key Vault", "Stores server-side credentials")
    }
    Rel(learner, browser, "Studies and practises")
    Rel(browser, api, "Loads app assets and sends API requests", "HTTPS")
    Rel(api, google, "Exchanges authorization codes", "HTTPS")
    Rel(api, pg, "Reads and writes application records", "PostgreSQL over TLS")
    Rel(api, blob, "Reads and writes PDF bytes", "HTTPS and managed identity")
    Rel(api, vault, "Resolves secret references through App Service", "HTTPS and managed identity")
```

The browser bundle and API share one production origin. Workers are part of the browser application. A worker is a separate browser thread, so a calculation can run while the interface still responds to clicks.
