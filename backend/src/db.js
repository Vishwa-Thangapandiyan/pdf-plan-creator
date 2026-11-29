import pg from 'pg'

// One pool of database connections for the whole server.
// A pool keeps a few connections open and lends one to each query, which is much faster
// than connecting to Postgres for every request.
export function createPool(connectionString) {
  const pool = new pg.Pool({
    connectionString,
    max: 10,
    // Give up instead of waiting forever, so a stuck database can't use up the pool:
    connectionTimeoutMillis: 2000, // getting a connection
    query_timeout: 10000, // one query, measured here in Node
  })

  // If Postgres restarts or the network drops, an idle connection in the pool reports an error here.
  // Without a listener Node would crash; with one, the pool drops that connection and makes a new one later.
  pool.on('error', (err) => {
    console.error('Database connection lost:', err.message)
  })

  return pool
}
