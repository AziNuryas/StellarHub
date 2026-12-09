// Defense in depth for rendering shared observations.
// The database view is the primary privacy boundary; this helper ensures a
// raw base-table row can never leak private fields if it reaches a component.

const SAFE_FIELDS = [
  'id',
  'user_id',
  'object_name',
  'object_catalog_id',
  'object_type',
  'observed_at',
  'location_name',
  'bortle_scale',
  'seeing',
  'transparency',
  'shared_notes',
  'equipment',
  'image_url',
  'created_at',
  'updated_at',
]

export function sanitizeSharedObservation(log) {
  if (!log) return null
  if (log.visibility && log.visibility !== 'shared') return null

  const exact = log.share_exact_location === true

  const sanitized = {}
  for (const field of SAFE_FIELDS) {
    if (field in log) sanitized[field] = log[field]
  }

  sanitized.latitude = exact ? log.latitude ?? null : null
  sanitized.longitude = exact ? log.longitude ?? null : null

  return sanitized
}