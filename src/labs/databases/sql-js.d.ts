// Narrow types for the pinned SQL.js APIs used by this lab.
declare module 'sql.js' {
  export type SqlValue = number | bigint | string | Uint8Array | null
  export interface Statement {
    step(): boolean
    get(parameters?: null, config?: { useBigInt: boolean }): SqlValue[]
    getColumnNames(): string[]
    free(): boolean
  }
  export interface Database {
    run(sql: string): Database
    prepare(sql: string): Statement
    export(): Uint8Array
    getRowsModified(): number
    close(): void
  }
  export interface SqlJs {
    Database: new (image?: Uint8Array) => Database
  }
  export default function initSqlJs(config?: {
    locateFile?: (file: string) => string
  }): Promise<SqlJs>
}

declare module 'sql.js/dist/sql-wasm-browser.js' {
  export { default } from 'sql.js'
}
