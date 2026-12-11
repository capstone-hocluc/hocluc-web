export const matchesSettingsSearch = (text: string, query: string) => {
  const normalize = (value: string) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd')
  return normalize(text).includes(normalize(query.trim()))
}
