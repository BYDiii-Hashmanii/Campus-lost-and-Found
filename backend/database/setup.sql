-- New development database only. Reconstructed from campusFinding.edmx.
-- A single batch prevents execution against an existing database.
USE master;
IF DB_ID(N'CampusLostAndFound') IS NOT NULL
    THROW 50000, 'CampusLostAndFound already exists. Use a fresh instance.', 1;
EXEC(N'CREATE DATABASE CampusLostAndFound');
EXEC CampusLostAndFound.sys.sp_executesql N'
SET XACT_ABORT ON;
BEGIN TRANSACTION;

CREATE TABLE dbo.Users (
    UserId int IDENTITY PRIMARY KEY,
    FullName nvarchar(100) NOT NULL,
    CampusEmail nvarchar(254) NOT NULL UNIQUE,
    Password nvarchar(255) NOT NULL,
    CreatedAt datetime2(0) NOT NULL
);

CREATE TABLE dbo.Categories (
    CategoryId int IDENTITY PRIMARY KEY,
    CategoryName nvarchar(80) NOT NULL UNIQUE
);

CREATE TABLE dbo.Reports (
    ReportId int IDENTITY PRIMARY KEY,
    OwnerUserId int NOT NULL REFERENCES dbo.Users(UserId),
    CategoryId int NOT NULL REFERENCES dbo.Categories(CategoryId),
    ItemName nvarchar(120) NOT NULL,
    ReportType nvarchar(5) NOT NULL CHECK (ReportType IN (''Lost'', ''Found'')),
    Status nvarchar(8) NOT NULL CHECK (Status IN (''Open'', ''Resolved'')),
    Location nvarchar(150) NOT NULL,
    Description nvarchar(1000) NULL,
    PhotoUrl nvarchar(500) NULL,
    CreatedAt datetime2(0) NOT NULL,
    ResolvedAt datetime2(0) NULL
);

CREATE TABLE dbo.Conversations (
    ConversationId int IDENTITY PRIMARY KEY,
    ReportId int NOT NULL REFERENCES dbo.Reports(ReportId) ON DELETE CASCADE,
    StartedByUserId int NOT NULL REFERENCES dbo.Users(UserId),
    CreatedAt datetime2(0) NOT NULL,
    UNIQUE (ReportId, StartedByUserId)
);

CREATE TABLE dbo.Messages (
    MessageId int IDENTITY PRIMARY KEY,
    ConversationId int NOT NULL REFERENCES dbo.Conversations(ConversationId) ON DELETE CASCADE,
    SenderUserId int NOT NULL REFERENCES dbo.Users(UserId),
    MessageText nvarchar(1000) NOT NULL,
    SentAt datetime2(0) NOT NULL
);

CREATE INDEX IX_Messages_Thread ON dbo.Messages(ConversationId, SentAt, MessageId);
CREATE INDEX IX_Reports_Status ON dbo.Reports(Status, CategoryId);
INSERT dbo.Categories(CategoryName) VALUES (''Accessories''), (''Electronics''), (''Documents'');
COMMIT;
';
