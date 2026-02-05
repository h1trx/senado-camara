import puppeteer from "puppeteer";

class Votante {
    constructor(cc) {
        this.cc = cc
        this.names;
        this.surnames;
        this.departamento;
        this.municipio;
        this.direccion;
        this.puesto;
        this.mesa;
        this.vivo;
    }

    async init() {
        await this.#defuncion(this.cc)
        if (this.vivo !== "Vigente (Vivo)") return this; 
        
        await this.#adres(this.cc)
        if (!this.names) return this;

        await this.#registraduria(this.cc)
        return this
    }

    async #registraduria(cc) {
        const cedula = cc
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

            console.log({ datos });

            this.departamento = datos[0].DEPARTAMENTO
            this.municipio = datos[0].MUNICIPIO
            this.puesto = datos[0].PUESTO
            this.direccion = datos[0]['DIRECCIÓN']
            this.mesa = datos[0].MESA

        } catch (error) {
            console.log("Error en registraduria", error);
        } finally {
            if (browser) {
                await browser.close();
            }
        }
    }

    async #adres(cc) {

        const cedula = cc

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

            const nombres = data.rows.find(r => r.COLUMNAS === 'NOMBRES')?.DATOS || '';
            const apellidos = data.rows.find(r => r.COLUMNAS === 'APELLIDOS')?.DATOS || '';

            this.names = nombres;
            this.surnames = apellidos;

            console.dir(data, { depth: null });
        } catch (err) {
            console.log("error en Adres", err);
        } finally {
            if (browser) {
                await browser.close();
            }
        }
    }

    async #defuncion(cc) {
        const cedula = cc
        const enp = "https://defunciones.registraduria.gov.co:8443/VigenciaCedula/consulta"

        try {
            const response = await fetch(enp, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    nuip: cedula
                })
            })
            const { vigencia } = await response.json()
            this.vivo = vigencia
        } catch (e) {
            console.log(e)
            this.vivo = "Murido"
        }

    }
}

export default Votante
