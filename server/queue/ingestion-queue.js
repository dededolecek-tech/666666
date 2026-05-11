export const ensureQueueState = (db) => {
  db.ingestionQueue = Array.isArray(db.ingestionQueue) ? db.ingestionQueue : []
  db.syncLogs = Array.isArray(db.syncLogs) ? db.syncLogs : []
}

export const nextQueueId = (items = []) => items.length > 0
  ? Math.max(...items.map((item) => Number(item.id) || 0)) + 1
  : 1

export const enqueueIngestionJob = (db, input) => {
  ensureQueueState(db)
  const job = {
    id: nextQueueId(db.ingestionQueue),
    type: input.type || 'meter-reading',
    source: input.source || 'api',
    status: 'queued',
    priority: input.priority || 'normal',
    recordCount: Number(input.recordCount || 0),
    acceptedCount: 0,
    rejectedCount: 0,
    qualityScore: null,
    message: input.message || 'Queued for validation and normalization.',
    payloadPreview: input.payloadPreview || null,
    createdAt: new Date().toISOString(),
    startedAt: null,
    completedAt: null
  }
  db.ingestionQueue.unshift(job)
  db.ingestionQueue = db.ingestionQueue.slice(0, 200)
  return job
}

export const markJobRunning = (job) => {
  if (!job) return null
  job.status = 'processing'
  job.startedAt = new Date().toISOString()
  return job
}

export const markJobCompleted = (db, job, result = {}) => {
  if (!job) return null
  ensureQueueState(db)
  job.status = result.rejectedCount > 0 && result.acceptedCount > 0 ? 'partial' : result.rejectedCount > 0 ? 'failed' : 'completed'
  job.acceptedCount = Number(result.acceptedCount || 0)
  job.rejectedCount = Number(result.rejectedCount || 0)
  job.qualityScore = result.qualityScore ?? null
  job.message = result.message || 'Processed successfully.'
  job.completedAt = new Date().toISOString()
  db.syncLogs.unshift({
    id: nextQueueId(db.syncLogs),
    source: job.source,
    status: job.status,
    message: job.message,
    jobId: job.id,
    acceptedCount: job.acceptedCount,
    rejectedCount: job.rejectedCount,
    qualityScore: job.qualityScore,
    createdAt: new Date().toISOString()
  })
  db.syncLogs = db.syncLogs.slice(0, 300)
  return job
}

export const markJobFailed = (db, job, message) => {
  if (!job) return null
  ensureQueueState(db)
  job.status = 'failed'
  job.message = message || 'Processing failed.'
  job.completedAt = new Date().toISOString()
  db.syncLogs.unshift({
    id: nextQueueId(db.syncLogs),
    source: job.source,
    status: 'failed',
    message: job.message,
    jobId: job.id,
    acceptedCount: 0,
    rejectedCount: job.recordCount,
    qualityScore: 0,
    createdAt: new Date().toISOString()
  })
  db.syncLogs = db.syncLogs.slice(0, 300)
  return job
}

export const buildQueueSummary = (db) => {
  ensureQueueState(db)
  const counts = db.ingestionQueue.reduce((map, job) => {
    map[job.status] = (map[job.status] || 0) + 1
    return map
  }, {})
  const latest = db.ingestionQueue.slice(0, 10)
  return {
    total: db.ingestionQueue.length,
    queued: counts.queued || 0,
    processing: counts.processing || 0,
    completed: counts.completed || 0,
    partial: counts.partial || 0,
    failed: counts.failed || 0,
    latest,
    syncLogs: db.syncLogs.slice(0, 20)
  }
}
