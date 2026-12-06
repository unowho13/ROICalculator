-- 001: contact submissions table, insert procedure and the insert-only role.
-- Safe to run more than once. Run as the database's Microsoft Entra admin (you), in the dev database first.

IF SCHEMA_ID(N'contact') IS NULL EXEC(N'CREATE SCHEMA contact AUTHORIZATION dbo');
GO

-- Which numbered scripts have run, so you can see the database's version at a glance.
IF OBJECT_ID(N'contact.SchemaVersion', N'U') IS NULL
CREATE TABLE contact.SchemaVersion (
  Version   int           NOT NULL CONSTRAINT PK_SchemaVersion PRIMARY KEY,
  Script    nvarchar(200) NOT NULL,
  AppliedAt datetime2(0)  NOT NULL CONSTRAINT DF_SchemaVersion_AppliedAt DEFAULT SYSUTCDATETIME()
);
GO

-- Only name, email and message are collected. Id and ReceivedAt come from the API; SavedAt from the database.
IF OBJECT_ID(N'contact.Submissions', N'U') IS NULL
CREATE TABLE contact.Submissions (
  Id         uniqueidentifier NOT NULL CONSTRAINT PK_Submissions PRIMARY KEY,
  ReceivedAt datetime2(0)     NOT NULL,
  SavedAt    datetime2(0)     NOT NULL CONSTRAINT DF_Submissions_SavedAt DEFAULT SYSUTCDATETIME(),
  Name       nvarchar(100)    NOT NULL CONSTRAINT CK_Submissions_Name    CHECK (LEN(Name) > 0),
  Email      nvarchar(254)    NOT NULL CONSTRAINT CK_Submissions_Email   CHECK (Email LIKE N'%_@_%._%'),
  Message    nvarchar(max)    NOT NULL CONSTRAINT CK_Submissions_Message CHECK (LEN(Message) BETWEEN 1 AND 5000)
);
GO

-- The only way the API can write. Parameterized by design; a retry with the same Id is a no-op (idempotent),
-- so a message delivered twice never makes a duplicate row.
CREATE OR ALTER PROCEDURE contact.InsertSubmission
  @Id uniqueidentifier, @ReceivedAt datetime2(0), @Name nvarchar(100), @Email nvarchar(254), @Message nvarchar(max)
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF LEN(@Message) > 5000 THROW 50001, N'message too long', 1;
  INSERT INTO contact.Submissions (Id, ReceivedAt, Name, Email, Message)
  SELECT @Id, @ReceivedAt, @Name, @Email, @Message
  WHERE NOT EXISTS (SELECT 1 FROM contact.Submissions WITH (UPDLOCK, HOLDLOCK) WHERE Id = @Id);
END;
GO

-- Insert-only role: may run the procedure, nothing else. No SELECT, UPDATE or DELETE on any table.
IF DATABASE_PRINCIPAL_ID(N'contact_writer') IS NULL CREATE ROLE contact_writer AUTHORIZATION dbo;
GO
GRANT EXECUTE ON OBJECT::contact.InsertSubmission TO contact_writer;
DENY SELECT, INSERT, UPDATE, DELETE ON SCHEMA::contact TO contact_writer;
GO

IF NOT EXISTS (SELECT 1 FROM contact.SchemaVersion WHERE Version = 1)
  INSERT INTO contact.SchemaVersion (Version, Script) VALUES (1, N'001-create-contact.sql');
GO
