using System;
using System.Data.Entity.Infrastructure;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Web.Hosting;
using System.Web.Http;
using CampusLostAndFound.Models;

namespace CampusLostAndFound.Controllers
{
    [RoutePrefix("api/default")]
    public class DefaultController : ApiController
    {
        private const string PhotoPrefix = "api/default/photos/";
        private const int MaxPhotoBytes = 2 * 1024 * 1024;
        private readonly CampusLostAndFoundEntities db = new CampusLostAndFoundEntities();

        [HttpGet, Route("ping")]
        public HttpResponseMessage Ping()
        {
            return Request.CreateResponse(HttpStatusCode.OK, new { message = "API is working" });
        }

        [HttpPost, Route("register")]
        public HttpResponseMessage Register(AccountInput input)
        {
            string name = (input?.FullName ?? "").Trim();
            string email = (input?.CampusEmail ?? "").Trim().ToLowerInvariant();

            if (name.Length == 0 || name.Length > 100 ||
                email.Length > 254 || !new System.ComponentModel.DataAnnotations.EmailAddressAttribute().IsValid(email))
            {
                return Request.CreateResponse(HttpStatusCode.BadRequest, new { message = "Enter a name and a valid campus email." });
            }

            if (string.IsNullOrWhiteSpace(input?.Password) || input.Password.Length > 255)
                return Request.CreateResponse(HttpStatusCode.BadRequest, new { message = "Enter a password of up to 255 characters." });

            if (db.Users.Any(user => user.CampusEmail == email))
                return Request.CreateResponse(HttpStatusCode.Conflict, new { message = "This email is already registered." });

            var account = db.Users.Create();
            account.FullName = name;
            account.CampusEmail = email;
            account.Password = input.Password;
            account.CreatedAt = DateTime.UtcNow;
            db.Users.Add(account);

            try
            {
                db.SaveChanges();
            }
            catch (DbUpdateException)
            {
                if (db.Users.Any(user => user.CampusEmail == email))
                    return Request.CreateResponse(HttpStatusCode.Conflict, new { message = "This email is already registered." });
                throw;
            }

            return Request.CreateResponse(HttpStatusCode.Created, new { account.UserId, account.FullName, account.CampusEmail });
        }

        [HttpPost, Route("login")]
        public HttpResponseMessage Login(AccountInput input)
        {
            string email = (input?.CampusEmail ?? "").Trim().ToLowerInvariant();
            if (email.Length == 0 || email.Length > 254 ||
                string.IsNullOrWhiteSpace(input?.Password) || input.Password.Length > 255)
            {
                return Request.CreateResponse(HttpStatusCode.BadRequest, new { message = "Enter your campus email and password." });
            }

            var account = db.Users.Where(user => user.CampusEmail == email).FirstOrDefault();
            if (account == null || !string.Equals(account.Password, input.Password, StringComparison.Ordinal))
            {
                return Request.CreateResponse(HttpStatusCode.Unauthorized, new { message = "Incorrect email or password." });
            }

            return Request.CreateResponse(HttpStatusCode.OK, new { account.UserId, account.FullName, account.CampusEmail });
        }

        [HttpGet, Route("users")]
        public HttpResponseMessage Users()
        {
            var data = db.Users.OrderBy(user => user.FullName)
                .Select(user => new { user.UserId, user.FullName }).ToList();

            return Request.CreateResponse(HttpStatusCode.OK, data);
        }

        [HttpGet, Route("categories")]
        public HttpResponseMessage Categories()
        {
            var categories = db.Categories.OrderBy(category => category.CategoryName)
                .Select(category => new { category.CategoryId, category.CategoryName }).ToList();
            return Request.CreateResponse(HttpStatusCode.OK, categories);
        }

        [HttpGet, Route("reports")]
        public HttpResponseMessage Reports(string type = null, string search = null)
        {
            var reports = db.Reports.Where(report => report.Status == "Open");
            if (!string.IsNullOrWhiteSpace(type) && !string.Equals(type, "All", StringComparison.OrdinalIgnoreCase))
            {
                string reportType = NormalizeType(type);
                if (reportType == null) return Request.CreateResponse(HttpStatusCode.BadRequest, new { message = "Use Lost, Found, or All." });
                reports = reports.Where(report => report.ReportType == reportType);
            }

            if (!string.IsNullOrWhiteSpace(search))
            {
                search = search.Trim();
                reports = reports.Where(report => report.ItemName.Contains(search) || report.Location.Contains(search));
            }

            return Request.CreateResponse(HttpStatusCode.OK, ReportDetails(reports)
                .OrderByDescending(report => report.CreatedAt).ThenByDescending(report => report.ReportId).ToList());
        }

        [HttpGet, Route("reports/mine")]
        public HttpResponseMessage MyReports(int userId, string status = null)
        {
            var reports = db.Reports.Where(report => report.OwnerUserId == userId);
            if (!string.IsNullOrWhiteSpace(status) && !string.Equals(status, "All", StringComparison.OrdinalIgnoreCase))
            {
                if (string.Equals(status, "Open", StringComparison.OrdinalIgnoreCase))
                    reports = reports.Where(report => report.Status == "Open");
                else if (string.Equals(status, "Resolved", StringComparison.OrdinalIgnoreCase))
                    reports = reports.Where(report => report.Status == "Resolved");
                else
                    return Request.CreateResponse(HttpStatusCode.BadRequest, new { message = "Use Open, Resolved, or All." });
            }

            return Request.CreateResponse(HttpStatusCode.OK, ReportDetails(reports)
                .OrderByDescending(report => report.CreatedAt).ThenByDescending(report => report.ReportId).ToList());
        }

        [HttpGet, Route("reports/{id:int}")]
        public HttpResponseMessage GetReport(int id, int? userId = null)
        {
            var report = ReportDetails(db.Reports.Where(item => item.ReportId == id &&
                (item.Status == "Open" || item.OwnerUserId == userId))).SingleOrDefault();

            if (report == null)
                return Request.CreateResponse(HttpStatusCode.NotFound, new { message = "Report not found." });

            return Request.CreateResponse(HttpStatusCode.OK, report);
        }

        [HttpPost, Route("reports")]
        public HttpResponseMessage CreateReport(int userId, ReportInput input)
        {
            return SaveReport(userId, null, input);
        }

        [HttpPut, Route("reports/{id:int}")]
        public HttpResponseMessage UpdateReport(int id, int userId, ReportInput input)
        {
            return SaveReport(userId, id, input);
        }

        [HttpPost, Route("reports/{id:int}/resolve")]
        public HttpResponseMessage ResolveReport(int id, int userId)
        {
            var report = db.Reports.Where(item => item.ReportId == id && item.OwnerUserId == userId).FirstOrDefault();
            if (report == null) return Request.CreateResponse(HttpStatusCode.NotFound, new { message = "Your report was not found." });

            if (report.Status == "Open")
            {
                report.Status = "Resolved";
                report.ResolvedAt = DateTime.UtcNow;
                db.SaveChanges();
            }

            return GetReport(id, userId);
        }

        [HttpDelete, Route("reports/{id:int}")]
        public HttpResponseMessage DeleteReport(int id, int userId)
        {
            var report = db.Reports.Where(item => item.ReportId == id && item.OwnerUserId == userId).FirstOrDefault();
            if (report == null) return Request.CreateResponse(HttpStatusCode.NotFound, new { message = "Your report was not found." });

            string photoUrl = report.PhotoUrl;
            db.Reports.Remove(report);
            db.SaveChanges();
            DeletePhoto(photoUrl);
            return Request.CreateResponse(HttpStatusCode.NoContent);
        }

        [HttpGet, Route("summary")]
        public HttpResponseMessage Summary()
        {
            var counts = db.Reports.Where(report => report.Status == "Open")
                .GroupBy(report => report.CategoryId)
                .Select(group => new { CategoryId = group.Key, Count = group.Count() });

            var data = db.Categories.GroupJoin(counts,
                    category => category.CategoryId, count => count.CategoryId,
                    (category, matches) => new
                    {
                        category.CategoryId,
                        category.CategoryName,
                        OpenReportCount = matches.Select(count => (int?)count.Count).FirstOrDefault() ?? 0
                    })
                .OrderBy(category => category.CategoryName).ToList();

            return Request.CreateResponse(HttpStatusCode.OK, data);
        }

        [HttpPost, Route("reports/{id:int}/contact")]
        public HttpResponseMessage ContactOwner(int id, int userId, MessageInput input)
        {
            string messageText = ReadMessage(input);
            if (messageText == null) return Request.CreateResponse(HttpStatusCode.BadRequest, new { message = "Enter a message of 1 to 1000 characters." });

            if (!db.Users.Any(user => user.UserId == userId))
                return Request.CreateResponse(HttpStatusCode.BadRequest, new { message = "Choose an existing student." });

            var report = db.Reports.Where(item => item.ReportId == id && item.Status == "Open").FirstOrDefault();
            if (report == null) return Request.CreateResponse(HttpStatusCode.NotFound, new { message = "Open report not found." });
            if (report.OwnerUserId == userId) return Request.CreateResponse(HttpStatusCode.BadRequest, new { message = "This is your own report." });

            var conversation = db.Conversations.Where(item => item.ReportId == id && item.StartedByUserId == userId).FirstOrDefault();
            if (conversation != null)
                return AddMessage(conversation.ConversationId, userId, messageText);

            try
            {
                using (var transaction = db.Database.BeginTransaction())
                {
                    conversation = db.Conversations.Create();
                    conversation.ReportId = id;
                    conversation.StartedByUserId = userId;
                    conversation.CreatedAt = DateTime.UtcNow;
                    db.Conversations.Add(conversation);
                    db.SaveChanges();

                    var response = AddMessage(conversation.ConversationId, userId, messageText);
                    transaction.Commit();
                    return response;
                }
            }
            catch (DbUpdateException)
            {
                if (db.Conversations.Any(item => item.ReportId == id && item.StartedByUserId == userId))
                    return Request.CreateResponse(HttpStatusCode.Conflict, new { message = "The conversation already exists. Open it from your conversation list." });
                throw;
            }
        }

        [HttpGet, Route("conversations")]
        public HttpResponseMessage Conversations(int userId, int? reportId = null)
        {
            var data = db.Conversations
                .Join(db.Reports, conversation => conversation.ReportId, report => report.ReportId,
                    (conversation, report) => new { Conversation = conversation, Report = report })
                .Where(item => (item.Report.OwnerUserId == userId || item.Conversation.StartedByUserId == userId)
                    && (!reportId.HasValue || item.Report.ReportId == reportId))
                .Join(db.Users,
                    item => item.Report.OwnerUserId == userId ? item.Conversation.StartedByUserId : item.Report.OwnerUserId,
                    user => user.UserId,
                    (item, user) => new
                    {
                        item.Conversation.ConversationId,
                        item.Report.ReportId,
                        item.Report.ItemName,
                        item.Report.Status,
                        OtherStudent = user.FullName,
                        item.Conversation.CreatedAt
                    })
                .OrderByDescending(item => item.CreatedAt).ThenByDescending(item => item.ConversationId).ToList();

            return Request.CreateResponse(HttpStatusCode.OK, data);
        }

        [HttpGet, Route("conversations/{id:int}/messages")]
        public HttpResponseMessage Messages(int id, int userId)
        {
            if (!CanAccessConversation(id, userId))
                return Request.CreateResponse(HttpStatusCode.NotFound, new { message = "Conversation not found." });

            var data = db.Messages.Where(message => message.ConversationId == id)
                .Join(db.Users, message => message.SenderUserId, user => user.UserId,
                    (message, user) => new
                    {
                        message.MessageId,
                        message.SenderUserId,
                        SenderName = user.FullName,
                        message.MessageText,
                        message.SentAt
                    })
                .OrderBy(message => message.SentAt).ThenBy(message => message.MessageId).ToList();

            return Request.CreateResponse(HttpStatusCode.OK, data);
        }

        [HttpPost, Route("conversations/{id:int}/messages")]
        public HttpResponseMessage SendMessage(int id, int userId, MessageInput input)
        {
            if (!CanAccessConversation(id, userId))
                return Request.CreateResponse(HttpStatusCode.NotFound, new { message = "Conversation not found." });

            string messageText = ReadMessage(input);
            if (messageText == null) return Request.CreateResponse(HttpStatusCode.BadRequest, new { message = "Enter a message of 1 to 1000 characters." });
            return AddMessage(id, userId, messageText);
        }

        [HttpGet, Route("photos/{fileName}")]
        public HttpResponseMessage Photo(string fileName)
        {
            string path = PhotoPath(fileName);
            if (path == null) return Request.CreateResponse(HttpStatusCode.NotFound, new { message = "Photo not found." });

            try
            {
                var response = Request.CreateResponse(HttpStatusCode.OK);
                response.Content = new StreamContent(File.OpenRead(path));
                response.Content.Headers.ContentType = new MediaTypeHeaderValue(
                    fileName.EndsWith(".png", StringComparison.Ordinal) ? "image/png" : "image/jpeg");
                response.Headers.Add("X-Content-Type-Options", "nosniff");
                return response;
            }
            catch (FileNotFoundException)
            {
                return Request.CreateResponse(HttpStatusCode.NotFound, new { message = "Photo not found." });
            }
            catch (DirectoryNotFoundException)
            {
                return Request.CreateResponse(HttpStatusCode.NotFound, new { message = "Photo not found." });
            }
        }

        private HttpResponseMessage SaveReport(int userId, int? id, ReportInput input)
        {
            string itemName = (input?.ItemName ?? "").Trim();
            string location = (input?.Location ?? "").Trim();
            string description = input?.Description?.Trim();
            string reportType = NormalizeType(input?.ReportType);

            if (itemName.Length == 0 || itemName.Length > 120 || location.Length == 0 || location.Length > 150 ||
                reportType == null || (description != null && description.Length > 1000))
            {
                return Request.CreateResponse(HttpStatusCode.BadRequest, new { message = "Enter a valid item name, location, report type, and description." });
            }

            if (!db.Categories.Any(category => category.CategoryId == input.CategoryId))
                return Request.CreateResponse(HttpStatusCode.BadRequest, new { message = "Select a valid category." });

            if (!id.HasValue && !db.Users.Any(user => user.UserId == userId))
                return Request.CreateResponse(HttpStatusCode.BadRequest, new { message = "Choose an existing student." });

            var report = id.HasValue
                ? db.Reports.SingleOrDefault(item => item.ReportId == id.Value && item.OwnerUserId == userId)
                : db.Reports.Create();
            if (report == null) return Request.CreateResponse(HttpStatusCode.NotFound, new { message = "Your report was not found." });

            string oldPhoto = report.PhotoUrl;
            string newPhoto = null;

            if (!string.IsNullOrWhiteSpace(input.PhotoBase64))
            {
                byte[] image;
                string extension;
                if (!TryReadPhoto(input.PhotoBase64, out image, out extension))
                    return Request.CreateResponse(HttpStatusCode.BadRequest, new { message = "Use a JPEG or PNG photo up to 2 MB, encoded as raw Base64." });

                string fileName = Guid.NewGuid().ToString("N") + extension;
                string path = PhotoPath(fileName);
                newPhoto = PhotoPrefix + fileName;

                try
                {
                    Directory.CreateDirectory(Path.GetDirectoryName(path));
                    File.WriteAllBytes(path, image);
                }
                catch
                {
                    DeletePhoto(newPhoto);
                    throw;
                }

                report.PhotoUrl = newPhoto;
            }
            else if (input.RemovePhoto)
            {
                report.PhotoUrl = null;
            }

            report.CategoryId = input.CategoryId;
            report.ItemName = itemName;
            report.ReportType = reportType;
            report.Location = location;
            report.Description = description;

            if (!id.HasValue)
            {
                report.OwnerUserId = userId;
                report.Status = "Open";
                report.CreatedAt = DateTime.UtcNow;
                db.Reports.Add(report);
            }

            try
            {
                db.SaveChanges();
            }
            catch
            {
                DeletePhoto(newPhoto);
                throw;
            }

            if (oldPhoto != report.PhotoUrl) DeletePhoto(oldPhoto);

            var saved = ReportDetails(db.Reports.Where(item => item.ReportId == report.ReportId)).Single();
            return Request.CreateResponse(id.HasValue ? HttpStatusCode.OK : HttpStatusCode.Created, saved);
        }

        private IQueryable<ReportResult> ReportDetails(IQueryable<Report> reports)
        {
            return reports.Join(db.Categories,
                    report => report.CategoryId, category => category.CategoryId,
                    (report, category) => new { Report = report, category.CategoryName })
                .Join(db.Users, item => item.Report.OwnerUserId, user => user.UserId,
                    (item, user) => new ReportResult
                    {
                        ReportId = item.Report.ReportId,
                        OwnerUserId = item.Report.OwnerUserId,
                        PostedBy = user.FullName,
                        CategoryId = item.Report.CategoryId,
                        CategoryName = item.CategoryName,
                        ItemName = item.Report.ItemName,
                        ReportType = item.Report.ReportType,
                        Status = item.Report.Status,
                        Location = item.Report.Location,
                        Description = item.Report.Description,
                        PhotoUrl = item.Report.PhotoUrl,
                        CreatedAt = item.Report.CreatedAt,
                        ResolvedAt = item.Report.ResolvedAt
                    });
        }

        private bool CanAccessConversation(int conversationId, int userId)
        {
            return db.Conversations.Where(conversation => conversation.ConversationId == conversationId)
                .Join(db.Reports, conversation => conversation.ReportId, report => report.ReportId,
                    (conversation, report) => new { conversation.StartedByUserId, report.OwnerUserId })
                .Any(item => item.StartedByUserId == userId || item.OwnerUserId == userId);
        }

        private HttpResponseMessage AddMessage(int conversationId, int userId, string text)
        {
            var message = db.Messages.Create();
            message.ConversationId = conversationId;
            message.SenderUserId = userId;
            message.MessageText = text;
            message.SentAt = DateTime.UtcNow;
            db.Messages.Add(message);
            db.SaveChanges();

            return Request.CreateResponse(HttpStatusCode.Created, new
            {
                message.MessageId,
                message.ConversationId,
                message.SenderUserId,
                message.MessageText,
                message.SentAt
            });
        }

        private static string NormalizeType(string type)
        {
            if (string.Equals(type?.Trim(), "Lost", StringComparison.OrdinalIgnoreCase)) return "Lost";
            if (string.Equals(type?.Trim(), "Found", StringComparison.OrdinalIgnoreCase)) return "Found";
            return null;
        }

        private static string ReadMessage(MessageInput input)
        {
            string text = (input?.MessageText ?? "").Trim();
            return text.Length > 0 && text.Length <= 1000 ? text : null;
        }

        private static string PhotoPath(string fileName)
        {
            Guid ignored;
            if (fileName == null || fileName.Length != 36 ||
                !Guid.TryParseExact(fileName.Substring(0, 32), "N", out ignored))
                return null;

            string extension = fileName.Substring(32);
            if (extension != ".jpg" && extension != ".png") return null;
            return Path.Combine(HostingEnvironment.MapPath("~/App_Data/ReportPhotos"), fileName);
        }

        private static bool TryReadPhoto(string base64, out byte[] image, out string extension)
        {
            image = null;
            extension = null;
            if (base64.Length > ((MaxPhotoBytes + 2) / 3) * 4) return false;
            try
            {
                image = Convert.FromBase64String(base64);
            }
            catch (FormatException)
            {
                return false;
            }

            if (image.Length > MaxPhotoBytes) return false;

            if (image.Length >= 4 && image[0] == 0xff && image[1] == 0xd8 && image[2] == 0xff)
                extension = ".jpg";
            else if (image.Length >= 8 && image.Take(8).SequenceEqual(
                new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 }))
                extension = ".png";
            return extension != null;
        }

        private static void DeletePhoto(string photoUrl)
        {
            if (photoUrl == null || !photoUrl.StartsWith(PhotoPrefix, StringComparison.Ordinal)) return;
            string path = PhotoPath(photoUrl.Substring(PhotoPrefix.Length));
            if (path == null) return;

            try
            {
                File.Delete(path);
            }
            catch (IOException error)
            {
                System.Diagnostics.Trace.TraceWarning("Photo cleanup failed: {0}", error.Message);
            }
            catch (UnauthorizedAccessException error)
            {
                System.Diagnostics.Trace.TraceWarning("Photo cleanup failed: {0}", error.Message);
            }
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing) db.Dispose();
            base.Dispose(disposing);
        }

        public class AccountInput
        {
            public string FullName { get; set; }
            public string CampusEmail { get; set; }
            public string Password { get; set; }
        }

        public class ReportInput
        {
            public int CategoryId { get; set; }
            public string ItemName { get; set; }
            public string ReportType { get; set; }
            public string Location { get; set; }
            public string Description { get; set; }
            public string PhotoBase64 { get; set; }
            public bool RemovePhoto { get; set; }
        }

        public class MessageInput
        {
            public string MessageText { get; set; }
        }

        private class ReportResult
        {
            public int ReportId { get; set; }
            public int OwnerUserId { get; set; }
            public string PostedBy { get; set; }
            public int CategoryId { get; set; }
            public string CategoryName { get; set; }
            public string ItemName { get; set; }
            public string ReportType { get; set; }
            public string Status { get; set; }
            public string Location { get; set; }
            public string Description { get; set; }
            public string PhotoUrl { get; set; }
            public DateTime CreatedAt { get; set; }
            public DateTime? ResolvedAt { get; set; }
        }
    }
}
