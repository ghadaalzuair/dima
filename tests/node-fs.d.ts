// Tests run in Node; the app itself never touches the file system.
declare module 'node:fs' {
  export function readFileSync(path: URL | string, encoding: 'utf8'): string;
}
