# Campus Lost & Found

**Final-year student project · React Native CLI · ASP.NET Web API 2 · Entity Framework 6 · SQL Server**

A student loses a calculator in a lecture hall. A second student finds it, searches by location, and contacts the owner from the report. Both students can return to the same conversation. Once the calculator is returned, the owner marks it resolved and it disappears from open searches.

[Mobile screens](src/Screens) · [API controller](backend/CampusLostAndFound/Controllers/DefaultController.cs) · [Database script](backend/database/setup.sql) · [Run locally](#run-locally) · [API reference](#api-reference)

## What I built

I connected a React Native mobile interface to an IIS-hosted API and SQL Server. The main design problem was keeping the public list, personal reports, conversations and summary consistent as items change hands.

| Mobile area | What happens |
| --- | --- |
| Accounts | Register with a name, campus email and password. Sign in or sign out. |
| Browse | Search open items by name or location and filter by Lost or Found. |
| My Reports | Create, edit, resolve or delete a report. Filter by All, Open or Resolved. Deletion requires confirmation. |
| Messages | Start a conversation from a report, reopen it from the inbox and exchange replies. |
| Summary | View open report counts by category, including categories with zero reports. |

**A few implementation decisions**

- **Resolve and delete have different effects.** Resolving preserves the report and conversation history. Deleting removes the report, cascades to its threads and messages, and triggers photo cleanup.
- **One thread per report and contacting student.** A second contact from the same student reuses the conversation. A different student gets a separate thread. The setup script enforces this with a unique key.
- **Counts come from the server.** The summary groups open reports and joins the counts to all categories. It stays independent of the current search filter.
- **Photos stay outside the database.** SQL Server stores a relative URL. The mobile client can use the same record over USB or Wi-Fi.

## Architecture

```mermaid
flowchart LR
    UI[React Native screens] -->|request| Client[Shared fetch helper]
    Client -->|HTTP and JSON| IIS[IIS application]
    IIS --> API[DefaultController]
    API --> EF[Entity Framework 6]
    EF --> DB[(SQL Server)]
    API --> Files[App_Data / ReportPhotos]
    API -->|JPEG or PNG| UI
```

| Source | Responsibility |
| --- | --- |
| [index.js](index.js) and [App.js](App.js) | Register the app, manage sign-in state, tabs, navigation, data loading and refresh. |
| [src/DataBase/api.js](src/DataBase/api.js) | Build URLs, send JSON with fetch, handle API errors and empty responses, resolve image paths. |
| [src/Screens](src/Screens) | Account forms, report lists, details, create/edit form, inbox, conversation and summary. |
| [src/components.js](src/components.js) and [src/styles.js](src/styles.js) | Shared fields, buttons, filters, badges and visual styles. |
| [WebApiConfig.cs](backend/CampusLostAndFound/App_Start/WebApiConfig.cs) | Enable attribute routing and JSON responses. |
| [Web.config](backend/CampusLostAndFound/Web.config) | Framework, IIS handlers and a sample Entity Framework connection. |
| [campusFinding.edmx](backend/CampusLostAndFound/Models/campusFinding.edmx) | Database-first mapping between SQL tables and C# entities. |

### Follow a message through the code

1. [Report details](src/Screens/report_details.js) opens Contact with the report ID.
2. [Conversation](src/Screens/conversation.js) sends the first message to the contact route. For example, student 5 contacting report 8 sends this request. The IDs are illustrative.

```http
POST /CampusLostAndFound/api/default/reports/8/contact?userId=5 HTTP/1.1
Content-Type: application/json

{"MessageText":"I handed the calculator to the library desk."}
```

3. The controller checks the report is open and the sender is not its owner. It finds or creates a conversation, saves the message and returns a message record with a `ConversationId`.
4. If the returned ID is 10, [App.js](App.js) loads `GET /conversations/10/messages?userId=5`. Replies use POST on the same path. The sender ID determines which side displays the message.
5. [Messages](src/Screens/messages.js) opens saved threads by conversation ID. Reopening or refreshing fetches the latest messages. There is no live socket connection.

### Photo upload and retrieval

The [report form](src/Screens/report_form.js) uses react-native-image-picker. It previews the local URI and sends raw Base64 in `PhotoBase64` without a data URL prefix. The client and API check the file signature and decoded size (JPEG or PNG, up to 2 MiB). Base64 increases request size by roughly a third.

The controller decodes the bytes, generates a GUID filename and writes the file under `App_Data/ReportPhotos`. The database holds a path such as `api/default/photos/<guid>.jpg`. The image request returns binary image data. On this IIS setup a bare .jpg or .png path was handled as a static file. The client adds a trailing slash to these API paths so the request reaches the controller. Editing can retain, replace or remove an image.

## Database

```mermaid
erDiagram
    USERS ||--o{ REPORTS : owns
    CATEGORIES ||--o{ REPORTS : classifies
    REPORTS ||--o{ CONVERSATIONS : has
    USERS ||--o{ CONVERSATIONS : starts
    CONVERSATIONS ||--o{ MESSAGES : contains
    USERS ||--o{ MESSAGES : sends
```

| Table | Primary key | Main fields and relationships |
| --- | --- | --- |
| Users | UserId | FullName, CampusEmail, Password, CreatedAt |
| Categories | CategoryId | CategoryName |
| Reports | ReportId | OwnerUserId, CategoryId, ItemName, ReportType, Status, Location, Description, PhotoUrl, CreatedAt, ResolvedAt |
| Conversations | ConversationId | ReportId, StartedByUserId, CreatedAt |
| Messages | MessageId | ConversationId, SenderUserId, MessageText, SentAt |

The controller writes UTC timestamps. The owner is derived from the report. The other participant is the student who initiated the conversation. The [setup script](backend/database/setup.sql) reconstructs a starter database from the EDMX and controller rules. It includes example categories only. It is intended for a new database, with no personal records or uploaded photos.

## Run locally

### 1. Prepare SQL Server and the API

1. On Windows, install SQL Server, SQL Server Management Studio, Visual Studio with ASP.NET and web development, and the .NET Framework 4.8 targeting pack.
2. Open [setup.sql](backend/database/setup.sql) in SSMS and run it against a development instance with permission to create a database. Use a fresh database name if you already have a database called CampusLostAndFound.
3. Open [CampusLostAndFound.sln](backend/CampusLostAndFound.sln), restore NuGet packages and build. The solution uses classic ASP.NET Web API 2 and EF6 Database First.
4. In the local Web.config, set the provider connection's data source and initial catalog for your SQL instance. The example uses local SQL Server and Windows authentication. Keep the EntityClient metadata and context name intact. Grant the runtime identity the necessary database read/write permissions. Keep private connection settings out of commits.

### 2. Publish to IIS

1. Enable IIS with ASP.NET 4.x and .NET Extensibility. Create an application pool using CLR v4.0 and Integrated pipeline mode.
2. Publish the web project from Visual Studio to a folder using Release configuration. In IIS Manager add an **Application** under Default Web Site with alias `CampusLostAndFound`, that physical folder and the application pool.
3. Give the pool identity read access to the application and write access to `App_Data/ReportPhotos`. Create the photo folder if necessary. Ensure the published configuration uses your development database.
4. Check both URLs on the PC. Ping checks routing. Categories also checks the database connection.

```powershell
Invoke-RestMethod http://localhost/CampusLostAndFound/api/default/ping
Invoke-RestMethod http://localhost/CampusLostAndFound/api/default/categories
```

Expected ping response is `{"message":"API is working"}`. This is a local IIS deployment. GitHub hosts the source code only.

### 3. Connect the Android app

Use Node.js 22.11+ (Node 24 recommended), JDK 17, Android SDK platform 37, Build Tools 37.0.0 and NDK 27.1.12297006. Install Android platform tools, configure ANDROID_HOME, enable USB debugging and authorize the computer on the device.

In PowerShell at the repository root, run the following for the USB setup.

```powershell
npm ci
Copy-Item .env.example .env
adb devices
adb reverse tcp:8080 tcp:80
adb reverse tcp:8081 tcp:8081
npm start -- --reset-cache
```

Keep Metro running. In a second terminal at the same location run

```powershell
npx react-native run-android --active-arch-only --no-packager
```

Approve installation on the phone if prompted. Repeat the port forwarding after reconnecting USB. Metro serves JavaScript on port 8081. Port 8080 on the phone forwards to IIS port 80 on the computer.

| Connection | EXPO_PUBLIC_API_URL in .env |
| --- | --- |
| Android USB with the forwarding above | `http://127.0.0.1:8080/CampusLostAndFound` |
| Android Studio emulator | `http://10.0.2.2/CampusLostAndFound` |
| Phone on the same trusted Wi-Fi | `http://<PC-LAN-IP>/CampusLostAndFound` |

For Wi-Fi, find the PC's IPv4 address with `ipconfig`. Check IIS bindings and firewall access for your private network. Test the ping URL in the phone browser. The phone's localhost normally refers to the phone itself.

The app uses React Native CLI. The environment variable retains its earlier name for compatibility. [Babel](babel.config.js) reads the shell variable first, then .env. The value is public in the bundle. Supply the application base only. The client appends `/api/default` once. Restart Metro with `--reset-cache` after changes.

## API reference

All paths below are relative to `/CampusLostAndFound/api/default`. Replace `{id}` with the appropriate report or conversation ID. The login and registration responses include UserId, FullName and CampusEmail.

| Method | Path | Purpose or body |
| --- | --- | --- |
| GET | /ping | Check API availability |
| POST | /register | FullName, CampusEmail, Password |
| POST | /login | CampusEmail, Password |
| GET | /users | Student IDs and names |
| GET | /categories | Category choices |
| GET | /reports?type=All&search= | Open reports, filter All/Lost/Found |
| GET | /reports/mine?userId=5&status=All | All/Open/Resolved |
| GET | /reports/{id}?userId=5 | Details, including owner access to resolved items |
| POST | /reports?userId=5 | Create using report JSON |
| PUT | /reports/{id}?userId=5 | Update using report JSON |
| POST | /reports/{id}/resolve?userId=5 | Mark resolved |
| DELETE | /reports/{id}?userId=5 | Delete, success returns HTTP 204 |
| POST | /reports/{id}/contact?userId=5 | First MessageText |
| GET | /conversations?userId=5 | Inbox, optional reportId filter |
| GET | /conversations/{id}/messages?userId=5 | Chronological history |
| POST | /conversations/{id}/messages?userId=5 | Reply with MessageText |
| GET | /summary | CategoryName and OpenReportCount by CategoryId |
| GET | /photos/{fileName}/ | JPEG or PNG stream |

Example report body (choose a CategoryId returned by the API)

```json
{
  "ItemName": "Scientific calculator",
  "ReportType": "Lost",
  "CategoryId": 2,
  "Location": "Lecture hall B",
  "Description": "Black cover with a small blue sticker.",
  "PhotoBase64": null,
  "RemovePhoto": false
}
```

## Verification and demo

```powershell
npm run lint
npm test -- --runInBand
```

The [tests](__tests__) exercise sign-in and navigation with a mocked API, URL construction, JSON requests, empty delete responses and API errors. Android is the primary demo platform. The iOS project is included but has not been validated.

For an end-to-end demo, use two disposable accounts. Create a Lost report with a photo from the first account. Find it by location from the second account and send a message. Sign back in as the owner, reopen the conversation, reply and mark the report resolved. Check that Browse excludes it, My Reports retains it and the category count decreases.

## Limitations and next steps

This is a student prototype for controlled demonstrations. Use test credentials and sample items only. The current API stores plaintext passwords and trusts a client-supplied userId. Anyone able to call it can impersonate another user. Keep this version off the public internet.

Before wider deployment, replace the account flow with authenticated sessions and password hashing, derive identity on the server, restrict photo access, enforce HTTPS and add integration tests for permissions, deletion and file cleanup.

