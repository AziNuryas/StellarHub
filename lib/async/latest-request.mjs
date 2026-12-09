export function createLatestRequest() {
  let latest = 0

  return {
    begin() {
      latest += 1
      return latest
    },
    isLatest(id) {
      return id === latest
    },
  }
}
