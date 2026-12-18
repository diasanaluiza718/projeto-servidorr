
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

// Enviar arquivos
function enviarArquivo(resposta, arquivo, tipo, status = 200) {
    const conteudo = fs.readFileSync(
        path.join(__dirname, arquivo)
    );

    resposta.writeHead(status, {
        "Content-Type": tipo
    });

    resposta.end(conteudo);
}

// Carregar atletas
function carregarAtletas() {
    const texto = fs.readFileSync(
        path.join(__dirname, "dados", "atletas.json"),
        "utf-8"
    );

    return JSON.parse(texto);
}

// Escapar HTML para evitar injeção de código
function escaparHTML(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, function (caractere) {
        const entidades = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entidades[caractere];
    });
}

// Autenticar atleta
function autenticar(codigo, senha) {
    const atletas = carregarAtletas();

    const atleta = atletas.find(function (a) {
        return String(a.codigo) === String(codigo) &&
               a.senha === senha;
    });

    return atleta || null;
}

// Gerar portal do atleta
function gerarPortal(atleta) {
    let linhas = "";

    const participacoes = atleta.participacoes || [];

    participacoes.forEach(function (p) {
        linhas += `
            <tr>
                <td>${escaparHTML(p.nome)}</td>
                <td>${escaparHTML(p.partidas)}</td>
                <td>${escaparHTML(p.gols)}</td>
            </tr>
        `;
    });

    const total = participacoes.length;

    const caminhoPortal = path.join(
        __dirname,
        "paginas",
        "portal.html"
    );

    const arquivoPortal = fs.existsSync(caminhoPortal)
        ? caminhoPortal
        : path.join(__dirname, "portal.html");

    let html = fs.readFileSync(arquivoPortal, "utf-8");

    html = html.replaceAll("{{NOME}}", escaparHTML(atleta.nome));
    html = html.replaceAll("{{CODIGO}}", escaparHTML(atleta.codigo));
    html = html.replaceAll("{{PARTIDAS}}", escaparHTML(atleta.partidas ?? 0));
    html = html.replaceAll("{{ADVERSARIOS}}", escaparHTML(atleta.adversarios ?? 0));
    html = html.replaceAll("{{GOLS}}", escaparHTML(atleta.gols ?? 0));
    html = html.replaceAll("{{TOTAL}}", escaparHTML(total));
    html = html.replaceAll("{{PARTICIPAÇOES}}", linhas);

    return html;
}

// Processar login
function processarLogin(requisicao, resposta) {
    let dados = "";

    requisicao.setEncoding("utf8");

    requisicao.on("data", function (parte) {
        dados += parte;
    });

    requisicao.on("end", function () {
        try {
            const parametros = new URLSearchParams(dados);

            const codigo = parametros.get("codigo");
            const senha = parametros.get("senha");

            if (!codigo || !senha) {
                resposta.writeHead(400, {
                    "Content-Type": "text/html; charset=utf-8"
                });

                resposta.end("Preencha o código e a senha.");
                return;
            }

            const atleta = autenticar(codigo, senha);

            if (!atleta) {
                resposta.writeHead(401, {
                    "Content-Type": "text/html; charset=utf-8"
                });

                resposta.end("Código ou senha incorretos.");
                return;
            }

            const html = gerarPortal(atleta);

            resposta.writeHead(200, {
                "Content-Type": "text/html; charset=utf-8"
            });

            resposta.end(html);

        } catch (erro) {
            console.error("Erro no login:", erro);

            resposta.writeHead(500, {
                "Content-Type": "text/plain; charset=utf-8"
            });

            resposta.end("Erro interno do servidor.");
        }
    });
}

// Criar servidor
const servidor = http.createServer(function (requisicao, resposta) {

    if (requisicao.method === "GET" && requisicao.url === "/") {
        enviarArquivo(
            resposta,
            "paginas/login.html",
            "text/html; charset=utf-8"
        );

    } else if (
        requisicao.method === "POST" &&
        requisicao.url === "/login"
    ) {
        processarLogin(requisicao, resposta);

    } else {
        resposta.writeHead(404, {
            "Content-Type": "text/plain; charset=utf-8"
        });

        resposta.end("Página não encontrada.");
    }
});

// Iniciar servidor
const PORTA = 3000;

servidor.listen(PORTA, function () {
    console.log(`Servidor rodando em http://localhost:${PORTA}`);
});
