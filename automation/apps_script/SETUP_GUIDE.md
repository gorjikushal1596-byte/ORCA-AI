# Gmail → Drive Auto-Ingestion Setup Guide (One-Time Manual Click)

1. Go to [script.google.com](https://script.google.com) and create a **New Project** named `ORCA AI Mail Sync`.
2. Paste the contents of `hackathon_mail_sync.gs` into `Code.gs`.
3. In **Project Settings**, enable **"Show appsscript.json manifest file in editor"** and paste `appsscript.json`.
4. Run `syncHackathonEmails` once manually and approve the OAuth scopes (`gmail.readonly`, `drive.file`).
5. Go to **Triggers → Add Trigger**:
   - Function: `syncHackathonEmails`
   - Event source: **Time-driven**
   - Type: **Minutes timer → Every 15 minutes**
6. After submitting on Jan 8, 2027, pause or delete the trigger.
