import { Pool } from "pg";
import { readFileSync } from "node:fs";



const ReadEnvVars = (env_name:string):string => {
    const env_value = process.env[env_name];
    if(!env_value) throw new Error(`Env variable ${env_name} is missing!`);
    return env_value;
};

const dbPassword = ():string => {

    const PASSWORD_PATH = ReadEnvVars("POSTGRES_PASSWORD_FILE");
    
    const db_password = readFileSync(PASSWORD_PATH, "utf8").replace(/[\r\n]+$/, "");
    if(!db_password) throw new Error("Cannot read db password");

    return db_password;
};

const pg_host = ReadEnvVars("POSTGRES_HOST");
const pg_port = ReadEnvVars("POSTGRES_PORT");
const pg_user = ReadEnvVars("POSTGRES_USER");
const pg_db   = ReadEnvVars("POSTGRES_DB");
const pg_password = dbPassword();

const pool = new Pool(
    {
        host: pg_host,
        port: Number(pg_port),
        user: pg_user,
        password: pg_password,
        database: pg_db,
    }
);
pool.on("error", (err) => {
  console.error("Idle Postgres client error:", err.message);
});

export default pool;