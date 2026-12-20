// Local test/preview only. Emulate D1's conversion of BLOB columns to plain arrays,
// transactional batches and async statement API with Node's built-in SQLite driver.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';

const source = path => readFileSync(new URL('../drizzle/'+path,import.meta.url),'utf8');
const input = value => {
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (typeof value === 'boolean') return Number(value);
  if (value === undefined || Array.isArray(value)) throw new TypeError('D1_TYPE_ERROR');
  return value;
};
const output = row => Object.fromEntries(Object.entries(row).map(([key,value]) =>
  [key, value instanceof Uint8Array ? Array.from(value) : value]));

export function database() {
  const sql = new DatabaseSync(':memory:');
  sql.exec('PRAGMA foreign_keys=ON');
  for (const {tag} of JSON.parse(source('meta/_journal.json')).entries) sql.exec(source(tag+'.sql'));
  function prepare(query,params=[]) {
    const execute = () => {
      const stmt = sql.prepare(query);
      if (stmt.columns().length) {
        const results = stmt.all(...params).map(output);
        const changes = /^\s*(?:INSERT|UPDATE|DELETE|REPLACE)\b/i.test(query)
          ? sql.prepare('SELECT changes() AS n').get().n : 0;
        return {success:true,results,meta:{changes}};
      }
      const {changes,lastInsertRowid} = stmt.run(...params);
      return {success:true,results:[],meta:{changes,last_row_id:Number(lastInsertRowid)}};
    };
    return {
      execute, bind:(...values)=>prepare(query,values.map(input)),
      async first(column) {
        const row = sql.prepare(query).get(...params);
        if (!row) return null;
        return column === undefined ? output(row) : output(row)[column];
      },
      async run() {return execute()},
      async all() {return execute()}
    };
  }
  return {
    prepare,
    async batch(statements) {
      sql.exec('BEGIN IMMEDIATE');
      try {
        const results = statements.map(stmt=>stmt.execute());
        sql.exec('COMMIT');
        return results;
      } catch (error) {
        sql.exec('ROLLBACK');
        throw error;
      }
    },
    close:()=>sql.close()
  };
}
