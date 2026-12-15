import { requestSmtpArchive } from "../utils/archiveServiceClient.js";

function archiveRequest(method, getPath, getBody) {
  return async (req, res) => {
    try {
      const payload = await requestSmtpArchive({
        method,
        path: getPath(req),
        body: getBody?.(req),
      });
      return res.status(200).json(payload);
    } catch (error) {
      return res.status(error.status && error.status < 500 ? error.status : 502).json({
        success: false,
        message: error.message || "SMTP VPS archive service is unavailable",
      });
    }
  };
}

export const getDataArchiveStatus = archiveRequest(
  "GET",
  () => "/status",
);
export const listDataArchiveConnections = archiveRequest(
  "GET",
  () => "/connections",
);
export const createDataArchiveConnection = archiveRequest(
  "POST",
  () => "/connections",
  (req) => ({ ...req.body, actorId: req.consoleUser._id }),
);
export const updateDataArchiveConnection = archiveRequest(
  "PATCH",
  (req) => `/connections/${encodeURIComponent(req.params.id)}`,
  (req) => ({ ...req.body, actorId: req.consoleUser._id }),
);
export const deleteDataArchiveConnection = archiveRequest(
  "DELETE",
  (req) => `/connections/${encodeURIComponent(req.params.id)}`,
);
export const testDataArchiveConnection = archiveRequest(
  "POST",
  (req) => `/connections/${encodeURIComponent(req.params.id)}/test`,
);
export const estimateDataArchive = archiveRequest(
  "POST",
  () => "/estimate",
  (req) => req.body,
);
export const startDataArchiveJob = archiveRequest(
  "POST",
  () => "/jobs",
  (req) => ({
    ...req.body,
    actorId: req.consoleUser._id,
    actorEmail: req.consoleUser.email,
  }),
);
export const listDataArchiveJobs = archiveRequest(
  "GET",
  (req) => `/jobs?${new URLSearchParams(req.query).toString()}`,
);
export const getDataArchiveJob = archiveRequest(
  "GET",
  (req) => `/jobs/${encodeURIComponent(req.params.id)}`,
);
export const resumeDataArchiveJob = archiveRequest(
  "POST",
  (req) => `/jobs/${encodeURIComponent(req.params.id)}/resume`,
);
export const getDataArchiveRecords = archiveRequest(
  "GET",
  (req) => `/records?${new URLSearchParams(req.query).toString()}`,
);
