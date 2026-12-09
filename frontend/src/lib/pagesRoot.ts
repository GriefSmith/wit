export function pagesRootFieldError(value: string): string | null {
  if (value.trim() === '') {
    return 'Enter a folder path.'
  }
  return null
}
