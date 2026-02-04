// votacion.js
import express from "express";
import puppeteer from "puppeteer";

const app = express();
const PORT = 3000;

app.use(express.json());

app.get("/", (req, res) => {
    res.send("IsAlive");
});

/**
 * Endpoint para consultar la Registraduría
 */
app.post("/consultar", async (req, res) => {
    const { cedula } = req.body;
    console.log(cedula);
    console.log(req.body);

    if (!cedula) {
        return res.status(400).json({ error: "Debes enviar la cédula en JSON" });
    }

    let browser;

    try {
        browser = await puppeteer.launch({
            headless: false,
            defaultViewport: null,
        });

        const page = await browser.newPage();
        await page.goto("https://consultacenso.registraduria.gov.co/consultar/", {
            waitUntil: "networkidle2",
        });

        await page.waitForSelector("#nuip", { timeout: 30000 });
        await page.type("#nuip", cedula, { delay: 100 });

        console.log(
            "Cédula ingresada. Completa manualmente el captcha y presiona 'Consultar'."
        );

        await page.waitForSelector("#consulta", { timeout: 0 });
        console.log("Tabla de resultados detectada. Extrayendo datos...");

        const datos = await page.evaluate(() => {
            const table = document.querySelector("#consulta");
            if (!table) return [];

            const headers = Array.from(table.querySelectorAll("thead th")).map((th) =>
                th.innerText.trim()
            );

            const rows = Array.from(table.querySelectorAll("tbody tr")).map((tr) => {
                const cells = Array.from(tr.querySelectorAll("td")).map((td) =>
                    td.innerText.trim()
                );
                const obj = {};
                headers.forEach((header, i) => {
                    obj[header] = cells[i] || "";
                });
                return obj;
            });

            return rows;
        });

        res.json({ datos });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: error.message });
    } finally {
        if (browser) {
            await browser.close();
        }
    }
});

/**
 * Endpoint para consultar ADRES
 */
app.post("/adres", async (req, res) => {
    const { cedula } = req.body;
    if (!cedula) {
        return res.status(400).json({ error: "Debe enviar la cédula" });
    }

    let browser;
    try {
        browser = await puppeteer.launch({ headless: false, defaultViewport: null });
        const page = await browser.newPage();
        await page.goto("https://aplicaciones.adres.gov.co/BDUA_Internet/Pages/ConsultarAfiliadoWeb_2.aspx", { waitUntil: "networkidle2" });

        // Rellenar la cédula y enviar
        await page.type("#txtNumDoc", cedula.toString());
        await page.click("#btnConsultar");

        // Esperar a que se abra la nueva pestaña de resultados
        const newPagePromise = new Promise((x) => browser.once("targetcreated", target => x(target.page())));
        const resultPage = await newPagePromise;

        await resultPage.waitForSelector("#GridViewBasica");

        // Extraer cabeceras y filas de la tabla
        const data = await resultPage.evaluate(() => {
            const table = document.querySelector("#GridViewBasica");
            const headers = Array.from(table.querySelectorAll("tr th")).map(th => th.innerText.trim());

            const rows = Array.from(table.querySelectorAll("tr")).slice(1).map(tr => {
                const cells = Array.from(tr.querySelectorAll("td")).map(td => td.innerText.trim());
                const obj = {};
                headers.forEach((header, idx) => {
                    obj[header] = cells[idx] || null;
                });
                return obj;
            });

            return { headers, rows };
        });

        res.json({ cedula, data });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Error al consultar Adres", details: err.message });
    } finally {
        if (browser) {
            await browser.close();
        }
    }
});

/**
 * Endpoint para consultar antecedentes Policía
 */
app.post("/policia", async (req, res) => {
    const { cedula } = req.body;
    if (!cedula) {
        return res.status(400).json({ error: "Debe enviar la cédula" });
    }

    let browser;
    try {
        browser = await puppeteer.launch({ headless: false, defaultViewport: null });
        const page = await browser.newPage();
        await page.goto("https://antecedentes.policia.gov.co:7005/WebJudicial/index.xhtml", { waitUntil: "networkidle2" });

        // Aceptar términos
        await page.waitForSelector('input[name="aceptaOption"][value="true"]');
        await page.click('input[name="aceptaOption"][value="true"]');
        await page.click("#continuarBtn");

        // Esperar a que cargue el formulario de consulta
        await page.waitForSelector("#cedulaInput");

        // Rellenar cédula y enviar
        await page.type("#cedulaInput", cedula.toString(), { delay: 100 });
        await page.clic("#j_idt17");

        console.log("Formulario enviado. Espera que aparezcan los resultados o resuelve el captcha manualmente.");

        // Esperar tabla de resultados (si existe), timeout opcional
        try {
            await page.waitForSelector("table", { timeout: 30000 });
            const data = await page.evaluate(() => {
                const table = document.querySelector("table");
                if (!table) return [];
                const headers = Array.from(table.querySelectorAll("thead th")).map(th => th.innerText.trim());
                const rows = Array.from(table.querySelectorAll("tbody tr")).map(tr => {
                    const cells = Array.from(tr.querySelectorAll("td")).map(td => td.innerText.trim());
                    const obj = {};
                    headers.forEach((h, i) => obj[h] = cells[i] || "");
                    return obj;
                });
                return { headers, rows };
            });
            res.json({ cedula, data });
        } catch {
            // Si no hay tabla, devolver mensaje
            res.json({ cedula, message: "No se encontraron resultados o requiere captcha" });
        }

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Error al consultar Policía", details: err.message });
    } finally {
        if (browser) {
            await browser.close();
        }
    }
});


app.listen(PORT, () => {
    console.log(`Servidor running at http://localhost:${PORT}`);
});
