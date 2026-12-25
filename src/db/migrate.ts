import pool from "./db.js";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";

try {
    //This create tracker table is NOT EXISTS
    await pool.query(
        `
        CREATE TABLE IF NOT EXISTS schema_migrations (
            file_name TEXT PRIMARY KEY,
            file_checksum TEXT NOT NULL,
            applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        `
    )

    //All variable
    const MIGRATIONS_DIR = path.join(import.meta.dirname, "migrations");
    const MIGRATIONS_FILES_ENTRY = await readdir(MIGRATIONS_DIR);
    const MIGRATIONS_FILES_NAME = MIGRATIONS_FILES_ENTRY.filter((MF) => MF.endsWith('.sql')).sort();
    const MIGRATIONS_FILES_PATH = [];
    const MIGRATIONS_FOR_COMPARATION:{file_name:string, file_checksum:string, normalized:string}[] = [];
    const NEW_MIGRATIONS_FILES:{file_name:string, file_checksum:string, normalized:string}[] = [];

    //Build file path array
    for(let fileName of MIGRATIONS_FILES_NAME){
        fileName = path.join(MIGRATIONS_DIR, fileName);
        MIGRATIONS_FILES_PATH.push(fileName)
    }

    //fetch rows from db
    const {rows} = await pool.query<{ file_name: string; file_checksum: string }>(
        `
        SELECT file_name, file_checksum FROM schema_migrations;
        `
    )

    //normalize, hash and build array of obj of comaparation
    for(let file of MIGRATIONS_FILES_PATH){
        const fileContent = await readFile(file, "utf8");
        const normalized =  fileContent.replace(/\r\n/g, "\n");
        const file_name = path.basename(file);
        const checksum =  createHash("sha256").update(normalized).digest("hex");
        MIGRATIONS_FOR_COMPARATION.push({file_name: file_name, file_checksum:checksum, normalized:normalized})
    }

    //===Start the 2 pass check for migration===

    const appliedFiles =  new Map<string, string>();
    for(let file of rows){
        const fileName = file.file_name;
        const checkSum = file.file_checksum;
        appliedFiles.set(fileName, checkSum)
    };

    //First pass
    for(let files of MIGRATIONS_FOR_COMPARATION){
        const localFileName = files.file_name;
        const locaFileChecksum = files.file_checksum;
        const checksumFromDB = appliedFiles.get(localFileName);

        if (!appliedFiles.has(localFileName)) NEW_MIGRATIONS_FILES.push(files);
        if (appliedFiles.has(localFileName) && ( checksumFromDB !== locaFileChecksum)) throw new Error(`Migration file named ${localFileName} has been edited.`);

    }

    //Second pass 
    for(let files of NEW_MIGRATIONS_FILES){
        const client = await pool.connect();
        try {
            await client.query("BEGIN");
            await client.query(files.normalized);
            await client.query(
                "INSERT INTO schema_migrations (file_name, file_checksum) VALUES ($1, $2)",
                [files.file_name, files.file_checksum]
            );
            await client.query("COMMIT")
            console.log(`Applied, File ${files.file_name}`)
        } catch (error) {
            await client.query("ROLLBACK")
            if (error instanceof Error){
                console.error(`File ${files.file_name} cannot be apply. ${error.message}`)
            }
            throw error;
            
        }
        finally{
            client.release();
        }
    }


    console.log(MIGRATIONS_DIR)
    console.log(MIGRATIONS_FILES_ENTRY)
    console.log(MIGRATIONS_FILES_NAME)
    console.log(MIGRATIONS_FILES_PATH)
    console.log(rows)
} catch (error) {
    throw error;
}finally{
    await pool.end();
}

