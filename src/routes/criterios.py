from flask import Blueprint, request, jsonify
from src.models.avaliacao import db, CriterioAvaliacao, TextoCriterio

criterios_bp = Blueprint('criterios', __name__)

@criterios_bp.route('/criterios', methods=['GET'])
def listar_criterios():
    """Lista todos os critérios ativos"""
    try:
        criterios = CriterioAvaliacao.query.filter_by(ativo=True).order_by(CriterioAvaliacao.ordem).all()
        return jsonify([criterio.to_dict() for criterio in criterios]), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500

@criterios_bp.route('/criterios/textos', methods=['GET'])
def listar_textos_criterios():
    """Lista todos os textos dos critérios"""
    try:
        textos = TextoCriterio.query.all()
        return jsonify([texto.to_dict() for texto in textos]), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500

@criterios_bp.route('/criterios', methods=['POST'])
def criar_criterio():
    """Cria um novo critério de avaliação"""
    try:
        dados = request.get_json()
        
        # Validação básica
        if not dados.get('nome'):
            return jsonify({'erro': 'Nome é obrigatório'}), 400
        
        criterio = CriterioAvaliacao(
            nome=dados['nome'],
            descricao=dados.get('descricao'),
            peso=dados.get('peso', 1.0)
        )
        
        db.session.add(criterio)
        db.session.commit()
        
        return jsonify(criterio.to_dict()), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500

@criterios_bp.route('/criterios/<int:criterio_id>', methods=['GET'])
def obter_criterio(criterio_id):
    """Obtém um critério específico"""
    try:
        criterio = CriterioAvaliacao.query.get_or_404(criterio_id)
        return jsonify(criterio.to_dict()), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500

@criterios_bp.route('/criterios/<int:criterio_id>', methods=['PUT'])
def atualizar_criterio(criterio_id):
    """Atualiza um critério"""
    try:
        criterio = CriterioAvaliacao.query.get_or_404(criterio_id)
        dados = request.get_json()
        
        # Atualizar campos
        if 'nome' in dados:
            criterio.nome = dados['nome']
        if 'descricao' in dados:
            criterio.descricao = dados['descricao']
        if 'peso' in dados:
            criterio.peso = dados['peso']
        
        db.session.commit()
        
        return jsonify(criterio.to_dict()), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500

@criterios_bp.route('/criterios/<int:criterio_id>', methods=['DELETE'])
def desativar_criterio(criterio_id):
    """Desativa um critério (soft delete)"""
    try:
        criterio = CriterioAvaliacao.query.get_or_404(criterio_id)
        criterio.ativo = False
        db.session.commit()
        
        return jsonify({'mensagem': 'Critério desativado com sucesso'}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500

@criterios_bp.route('/criterios/inicializar', methods=['POST'])
def inicializar_criterios_padrao():
    """Inicializa critérios padrão do sistema"""
    try:
        criterios_padrao = [
            {
                'nome': 'Conhecimento Técnico',
                'descricao': 'Domínio das competências técnicas necessárias para o cargo',
                'peso': 1.5
            },
            {
                'nome': 'Qualidade do Trabalho',
                'descricao': 'Precisão, atenção aos detalhes e padrão de qualidade das entregas',
                'peso': 1.5
            },
            {
                'nome': 'Produtividade',
                'descricao': 'Capacidade de entregar resultados dentro dos prazos estabelecidos',
                'peso': 1.5
            },
            {
                'nome': 'Comunicação',
                'descricao': 'Habilidade de se comunicar de forma clara e efetiva',
                'peso': 1.5
            },
            {
                'nome': 'Trabalho em Equipe',
                'descricao': 'Capacidade de colaborar e trabalhar bem com outros membros da equipe',
                'peso': 1.5
            },
            {
                'nome': 'Proatividade',
                'descricao': 'Iniciativa para identificar e resolver problemas antecipadamente',
                'peso': 1.0
            },
            {
                'nome': 'Cumprimento de Metas',
                'descricao': 'Capacidade de atingir os objetivos e metas estabelecidas',
                'peso': 2.0
            },
            {
                'nome': 'Inovação',
                'descricao': 'Capacidade de propor soluções criativas e inovadoras',
                'peso': 1.0
            },
            {
                'nome': 'Liderança',
                'descricao': 'Habilidade de liderar, influenciar e motivar outros',
                'peso': 1.0
            },
            {
                'nome': 'Desenvolvimento Contínuo',
                'descricao': 'Busca constante por aprendizado e crescimento profissional',
                'peso': 1.0
            }
        ]
        
        criterios_criados = []
        for criterio_data in criterios_padrao:
            # Verificar se já existe
            criterio_existente = CriterioAvaliacao.query.filter_by(nome=criterio_data['nome']).first()
            if not criterio_existente:
                criterio = CriterioAvaliacao(**criterio_data)
                db.session.add(criterio)
                criterios_criados.append(criterio_data['nome'])
        
        db.session.commit()
        
        return jsonify({
            'mensagem': f'{len(criterios_criados)} critérios criados com sucesso',
            'criterios': criterios_criados
        }), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500

