export type ObservationVisibility = 'private' | 'shared'

export interface ObservationLog {
  id: string
  user_id: string
  object_name: string
  object_catalog_id: string | null
  object_type: string | null
  observed_at: string
  location_name: string | null
  latitude: number | null
  longitude: number | null
  share_exact_location: boolean
  bortle_scale: number | null
  seeing: string | null
  transparency: string | null
  private_notes: string | null
  shared_notes: string | null
  equipment: string | null
  image_url: string | null
  exif: unknown | null
  visibility: ObservationVisibility
  post_id: string | null
  created_at: string
  updated_at: string
}

// Shape returned by the sanitized `shared_observation_logs` view. It never
// contains private_notes/exif, and coordinates are null unless the owner
// opted into sharing the exact location.
export interface SharedObservationLog {
  id: string
  user_id: string
  object_name: string
  object_catalog_id: string | null
  object_type: string | null
  observed_at: string
  location_name: string | null
  latitude: number | null
  longitude: number | null
  bortle_scale: number | null
  seeing: string | null
  transparency: string | null
  shared_notes: string | null
  equipment: string | null
  image_url: string | null
  created_at: string
  updated_at: string
}

export interface ObservationFormValues {
  object_name: string
  object_catalog_id: string
  object_type: string
  observed_at: string
  location_name: string
  latitude: string
  longitude: string
  share_exact_location: boolean
  bortle_scale: string
  seeing: string
  transparency: string
  private_notes: string
  shared_notes: string
  equipment: string
  image_url: string
  visibility: ObservationVisibility
}

export const EMPTY_OBSERVATION_FORM: ObservationFormValues = {
  object_name: '',
  object_catalog_id: '',
  object_type: '',
  observed_at: '',
  location_name: '',
  latitude: '',
  longitude: '',
  share_exact_location: false,
  bortle_scale: '',
  seeing: '',
  transparency: '',
  private_notes: '',
  shared_notes: '',
  equipment: '',
  image_url: '',
  visibility: 'private',
}