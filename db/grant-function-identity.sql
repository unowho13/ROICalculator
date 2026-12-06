-- Gives the Functions app's managed identity insert-only access. Run once per environment, as the Entra admin,
-- AFTER 001-create-contact.sql. Replace <function-app-name> with the Functions app's name (dev or prod).
-- Creates no password: the database trusts Microsoft Entra ID for this identity.

CREATE USER [<function-app-name>] FROM EXTERNAL PROVIDER;
ALTER ROLE contact_writer ADD MEMBER [<function-app-name>];
GO

-- Check: should list exactly one permission, EXECUTE on InsertSubmission (plus the DENY rows).
SELECT pr.name AS principal, pe.state_desc, pe.permission_name, OBJECT_SCHEMA_NAME(pe.major_id) + '.' + OBJECT_NAME(pe.major_id) AS object_name, pe.class_desc
FROM sys.database_permissions pe
JOIN sys.database_principals pr ON pe.grantee_principal_id = pr.principal_id
WHERE pr.name = N'contact_writer';
