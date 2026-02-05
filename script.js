import express from "express";
import puppeteer from "puppeteer";

import Votante from "./services/votante.service.js";

const app = express();
const PORT = 3000;

app.use(express.json());

app.get("/", (req, res) => {
    res.send("IsAlive");
});

app.post("/consultar", async (req, res) => {
    const { cedula } = req.body;
    //let response = []

    if (!cedula) {
        return res.status(400).json({ error: "Debes enviar la cédula en JSON" });
    }

    for (const cc of cedula) {
        try {
            const votante = await new Votante(cc).init()
            response.push(votante)
        } catch (e) {
            console.info("No se puede procesar cedula")
        }
    }

    //const promises = cedula.map(e => new Votante(e).init())
    //const response = await Promise.all(promises)
    
    res.json(response)
});

app.listen(PORT, () => {
    console.log(`Servidor running at http://localhost:${PORT}`);
});
