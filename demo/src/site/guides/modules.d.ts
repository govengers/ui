declare module 'virtual:look-files' {
  export const lookFiles: Record<string, import('./virtual').LookFiles>
}
declare module 'virtual:token-groups' {
  export const tokenGroups: import('./virtual').TokenGroup[]
}
declare module 'virtual:patterns' {
  export const guides: import('./virtual').Guide[]
}
