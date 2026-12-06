# Contact form database scripts

Numbered scripts, applied in order, dev first, then prod. Each is safe to run twice. `contact.SchemaVersion` shows which have run.

| Script | What it does |
|---|---|
| `migrations/001-create-contact.sql` | `contact.Submissions` table (Id, ReceivedAt, SavedAt, Name, Email, Message), the `contact.InsertSubmission` procedure, and the `contact_writer` role that may run that procedure and nothing else |
| `grant-function-identity.sql` | Once per environment: makes the Functions app's managed identity a database user in `contact_writer` |

**How to run (Azure):** sign in to the Azure portal as the database's Microsoft Entra admin, open the database, Query editor, paste the script, Run. Run it on the dev database, test, then on prod.

**Reading submissions:** as the Entra admin, `SELECT * FROM contact.Submissions ORDER BY ReceivedAt DESC;`. The API's identity can't read them.

**Adding a field later:** a new script `002-add-<field>.sql` adds a column that allows NULL (so the current API keeps working), updates the procedure with an optional parameter, and records version 2. Then the API change, then the form.
