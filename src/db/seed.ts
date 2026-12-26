import pool from "./db.js";

const EVENT_UUID_SEED = "801368c6-11ac-4450-a71e-7f580cc490cd";


try {
    await pool.query(
        `
        INSERT INTO events (id, name) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING
        `, [EVENT_UUID_SEED, "BigBang Global Tour"]
    )
}finally{
    await pool.end();
}