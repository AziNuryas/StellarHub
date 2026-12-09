const toNullableNumber = (value) => {
  if (value === '' || value === null || value === undefined) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export function validateObservationForm(input = {}) {
  const errors = {}

  const object_name = String(input.object_name ?? '').trim()
  if (!object_name) errors.object_name = 'Nama objek wajib diisi.'
  else if (object_name.length > 120) errors.object_name = 'Nama objek maksimal 120 karakter.'

  const observed_at = String(input.observed_at ?? '')
  if (!observed_at) errors.observed_at = 'Tanggal dan jam observasi wajib diisi.'
  else if (Number.isNaN(Date.parse(observed_at))) errors.observed_at = 'Format tanggal tidak valid.'

  const bortle_scale = toNullableNumber(input.bortle_scale)
  if (input.bortle_scale !== '' && input.bortle_scale != null && bortle_scale === null) {
    errors.bortle_scale = 'Bortle scale harus angka.'
  } else if (bortle_scale !== null && (!Number.isInteger(bortle_scale) || bortle_scale < 1 || bortle_scale > 9)) {
    errors.bortle_scale = 'Bortle scale harus 1-9.'
  }

  const latitude = toNullableNumber(input.latitude)
  const longitude = toNullableNumber(input.longitude)

  if ((latitude === null) !== (longitude === null)) {
    errors.coordinates = 'Lintang dan bujur harus diisi bersama.'
  } else if (latitude !== null && (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180)) {
    errors.coordinates = 'Koordinat di luar rentang yang valid.'
  }

  const share_exact_location = input.share_exact_location === true
  if (share_exact_location && (latitude === null || longitude === null)) {
    errors.share_exact_location = 'Aktifkan koordinat presisi hanya jika lengkap.'
  }

  const visibility = input.visibility === 'shared' ? 'shared' : 'private'

  const values = {
    object_name,
    object_catalog_id: String(input.object_catalog_id ?? '').trim(),
    object_type: String(input.object_type ?? '').trim(),
    observed_at,
    location_name: String(input.location_name ?? '').trim(),
    latitude: latitude === null ? '' : String(latitude),
    longitude: longitude === null ? '' : String(longitude),
    share_exact_location,
    bortle_scale: bortle_scale === null ? '' : String(bortle_scale),
    seeing: String(input.seeing ?? '').trim(),
    transparency: String(input.transparency ?? '').trim(),
    private_notes: String(input.private_notes ?? '').trim(),
    shared_notes: String(input.shared_notes ?? '').trim(),
    equipment: String(input.equipment ?? '').trim(),
    image_url: String(input.image_url ?? '').trim(),
    visibility,
  }

  return { errors, values }
}