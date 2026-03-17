import os
import sys
# DON'T CHANGE THIS !!!
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from flask import Flask, send_from_directory
from flask_cors import CORS
from src.models.avaliacao import db, Funcionario, CriterioAvaliacao, TextoCriterio, Avaliacao, DetalheAvaliacao, Dossie
from src.routes.user import user_bp
from src.routes.funcionarios import funcionarios_bp
from src.routes.criterios import criterios_bp
from src.routes.avaliacoes import avaliacoes_bp
from src.routes.relatorios import relatorios_bp
from src.routes.auth import auth_bp
from src.routes.dossies import dossies_bp
from src.routes.admin import admin_bp

app = Flask(__name__, static_folder=os.path.join(os.path.dirname(__file__), 'static'))
app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'avaliacao-secret-key-2025-secure')

# Habilitar CORS para todas as rotas com suporte a credenciais
CORS(app, supports_credentials=True)

# Registrar blueprints
app.register_blueprint(user_bp, url_prefix='/api')
app.register_blueprint(funcionarios_bp, url_prefix='/api')
app.register_blueprint(criterios_bp, url_prefix='/api')
app.register_blueprint(avaliacoes_bp, url_prefix='/api')
app.register_blueprint(relatorios_bp, url_prefix='/api')
app.register_blueprint(auth_bp, url_prefix='/api/auth')
app.register_blueprint(dossies_bp, url_prefix='/api')
app.register_blueprint(admin_bp, url_prefix='/api')

# ConfiguraÃ§Ã£o do banco de dados
app.config['SQLALCHEMY_DATABASE_URI'] = f"sqlite:///{os.path.join(os.path.dirname(__file__), 'database', 'app.db')}"
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

# Inicializar banco de dados
db.init_app(app)

# Criar tabelas e dados iniciais
with app.app_context():
    db.create_all()
    
    # Criar critÃ©rios padrÃ£o se nÃ£o existirem
    if CriterioAvaliacao.query.count() == 0:
        criterios = [
            {'nome': 'RepertÃ³rio', 'ordem': 1},
            {'nome': 'PrecisÃ£o', 'ordem': 2},
            {'nome': 'ComunicaÃ§Ã£o', 'ordem': 3},
            {'nome': 'Escalabilidade', 'ordem': 4},
            {'nome': 'Comportamental', 'ordem': 5}
        ]
        
        for criterio_data in criterios:
            criterio = CriterioAvaliacao(**criterio_data)
            db.session.add(criterio)
        
        db.session.commit()
        
        # Criar textos dos critÃ©rios
        textos_criterios = [
            # RepertÃ³rio
            {'id_criterio': 1, 'funcao': 'NARRADOR', 'texto': 'Realiza preparaÃ§Ã£o prÃ©via para as transmissÃµes e mantÃ©m-se atualizado pesquisando sobre times, atletas e eventos.'},
            {'id_criterio': 1, 'funcao': 'COMENTARISTA_JORNALISTA', 'texto': 'Possui amplo conhecimento cultural e esportivo, abrangendo aspectos sociais, histÃ³ricos, econÃ´micos e contemporÃ¢neos. Oferece uma perspectiva diferenciada, apresentando fatos, fazendo referÃªncias pertinentes e anÃ¡lises perspicazes. Realiza preparaÃ§Ã£o prÃ©via para as transmissÃµes e mantÃ©m-se atualizado pesquisando sobre times, atletas e eventos.'},
            {'id_criterio': 1, 'funcao': 'COMENTARISTA_EX_ATLETA', 'texto': 'Oferece a perspectiva do atleta com pontos de vista diferentes e bastidores. MantÃ©m-se atualizado sobre o mundo da modalidade e compreende profundamente as regras, tÃ¡ticas e estratÃ©gias do jogo.'},
            
            # PrecisÃ£o
            {'id_criterio': 2, 'funcao': 'NARRADOR', 'texto': 'Narra a imagem que o telespectador estÃ¡ vendo e Ã© atento a tudo que acontece. DÃ¡ espaÃ§o para comentaristas e repÃ³rteres e tem o timing correto para distribuir o jogo.'},
            {'id_criterio': 2, 'funcao': 'COMENTARISTA_JORNALISTA', 'texto': 'Se posiciona, enfrenta discussÃµes e polÃªmicas com transparÃªncia e autenticidade. NÃ£o tem receio de fazer crÃ­ticas, imprimindo uma assinatura aos seus comentÃ¡rios. Fornece informaÃ§Ãµes relevantes e confiÃ¡veis. DÃ¡ espaÃ§o para narradores e repÃ³rteres e tem o timing correto do comentÃ¡rio.'},
            
            # ComunicaÃ§Ã£o
            {'id_criterio': 3, 'funcao': 'NARRADOR', 'texto': 'Improvisa com credibilidade e seguranÃ§a. Tem autenticidade e leveza no ar.'},
            {'id_criterio': 3, 'funcao': 'COMENTARISTA_JORNALISTA', 'texto': 'Possui boa dicÃ§Ã£o e faz comentÃ¡rios claros, ritmados e envolventes. Explica conceitos de maneira acessÃ­vel, evitando opiniÃµes infundadas. Modera o uso de jargÃµes e termos tÃ©cnicos, traduzindo-os quando necessÃ¡rio. Tem autenticidade e leveza no ar.'},
            
            # Escalabilidade
            {'id_criterio': 4, 'funcao': 'NARRADOR', 'texto': 'Adapta-se Ã s necessidades dos diferentes plataformas. Narra 3 esportes ou mais.'},
            {'id_criterio': 4, 'funcao': 'COMENTARISTA_JORNALISTA', 'texto': 'Adapta-se facilmente Ã s necessidades das diferentes plataformas, mÃ­dias e programas, sendo facilmente alocado.'},
            
            # Comportamental
            {'id_criterio': 5, 'funcao': 'NARRADOR', 'texto': 'Ã‰ colaborativo com colegas de trabalho, dÃ¡ espaÃ§o para outras opiniÃµes e contribui para um ambiente inclusivo. Tem compromisso com a equipe, Ã© pontual, respeita todas as equipes sem distinÃ§Ã£o: controle, estÃºdio, UM, camarim, eventos, entre outros.'},
            {'id_criterio': 5, 'funcao': 'COMENTARISTA_JORNALISTA', 'texto': 'Ã‰ colaborativo com colegas de trabalho, dÃ¡ espaÃ§o para outras opiniÃµes e contribui para um ambiente inclusivo.'}
        ]
        
        for texto_data in textos_criterios:
            texto = TextoCriterio(**texto_data)
            db.session.add(texto)
        
        db.session.commit()

@app.route('/', defaults={'path': ''})
@app.route('/<path:path>')
def serve(path):
    static_folder_path = app.static_folder
    if static_folder_path is None:
            return "Static folder not configured", 404

    if path != "" and os.path.exists(os.path.join(static_folder_path, path)):
        return send_from_directory(static_folder_path, path)
    else:
        index_path = os.path.join(static_folder_path, 'index.html')
        if os.path.exists(index_path):
            return send_from_directory(static_folder_path, 'index.html')
        else:
            return "index.html not found", 404


if __name__ == '__main__':
    # Em produÃ§Ã£o, o ideal Ã© rodar a aplicaÃ§Ã£o usando um servidor WGSI (ex: Gunicorn).
    # O debug deve ser mantido False para seguranÃ§a.
    debug_mode = os.environ.get('FLASK_DEBUG', 'False').lower() in ('true', '1', 't')
    app.run(host='0.0.0.0', port=5002, debug=debug_mode)


