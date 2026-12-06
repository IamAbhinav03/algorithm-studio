# System context

```mermaid
C4Context
    title Algorithm Studio system context
    Person(learner, "Learner", "Studies lessons and practises")
    Person(teacher, "TA or professor", "Publishes work and reviews attempts")
    Person(admin, "Administrator", "Manages teaching access")
    System(studio, "Algorithm Studio", "Interactive lessons and saved practice")
    System_Ext(google, "Google Workspace", "Institutional identity provider")
    Rel(learner, studio, "Runs lessons and submits answers", "HTTPS")
    Rel(teacher, studio, "Publishes and reviews challenges", "HTTPS")
    Rel(admin, studio, "Manages application roles", "HTTPS")
    Rel(studio, google, "Exchanges a code and verifies identity", "OIDC over HTTPS")
```

Visitors can run lessons before signing in. Deployment operators also need Azure permissions to manage the infrastructure. Application administrator access is managed separately in Algorithm Studio.
