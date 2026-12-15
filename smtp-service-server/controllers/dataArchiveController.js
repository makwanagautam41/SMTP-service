import {
  createArchiveConnection,
  deleteArchiveConnection,
  estimateArchive,
  getArchiveJob,
  getArchiveStatus,
  listArchiveConnections,
  listArchiveJobs,
  resumeArchiveJob,
  searchArchiveRecords,
  startArchiveJob,
  testArchiveConnection,
  updateArchiveConnection,
} from "../services/dataArchive.js";

function handle(operation) {
  return async (req, res) => {
    try {
      const result = await operation(req);
      return res.json({ success: true, ...result });
    } catch (error) {
      console.error("[archive] Request failed:", error.message);
      return res.status(500).json({
        success: false,
        message: error.message || "Archive operation failed",
      });
    }
  };
}

export const getArchiveStatusController = handle(async () => ({
  status: await getArchiveStatus(),
}));

export const listArchiveConnectionsController = handle(async () => ({
  items: await listArchiveConnections(),
}));

export const createArchiveConnectionController = handle(async (req) => ({
  connection: await createArchiveConnection(req.body, req.body?.actorId),
}));

export const updateArchiveConnectionController = handle(async (req) => ({
  connection: await updateArchiveConnection(
    req.params.id,
    req.body,
    req.body?.actorId,
  ),
}));

export const deleteArchiveConnectionController = handle(async (req) => ({
  result: await deleteArchiveConnection(req.params.id),
}));

export const testArchiveConnectionController = handle(async (req) => ({
  result: await testArchiveConnection(req.params.id),
}));

export const estimateArchiveController = handle(async (req) => ({
  estimate: await estimateArchive(req.body),
}));

export const startArchiveJobController = handle(async (req) => ({
  job: await startArchiveJob(req.body, {
    id: req.body?.actorId,
    email: req.body?.actorEmail,
  }),
}));

export const resumeArchiveJobController = handle(async (req) => ({
  job: await resumeArchiveJob(req.params.id),
}));

export const listArchiveJobsController = handle(async (req) => ({
  items: await listArchiveJobs(req.query.limit),
}));

export const getArchiveJobController = handle(async (req) => ({
  job: await getArchiveJob(req.params.id),
}));

export const getArchiveRecordsController = handle(async (req) => ({
  ...await searchArchiveRecords(req.query),
}));
