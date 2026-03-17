from flask import Blueprint, request, jsonify, session
from src.models.avaliacao import db, Funcionario
from src.utils.filtros import filtro_mentor, is_super_viewer

funcionarios_bp = Blueprint('funcionarios', __name__)

@funcionarios_bp.route('/funcionarios', methods=['GET'])
def listar_funcionarios():
    """Lista os funcionários ativos — todos se for super viewer, ou filtrado por mentor"""
    try:
        if not session.get('authenticated'):
            return jsonify({'erro': 'Não autenticado'}), 401
        
        email_mentor = session.get('user_email')
        if not email_mentor:
            return jsonify({'erro': 'Email não encontrado na sessão'}), 401
        
        funcionarios_ativos = Funcionario.query.filter_by(ativo=True).all()
        
        # Super viewers veem todos; mentores normais veem apenas seus funcionários
        if is_super_viewer(email_mentor):
            funcionarios_filtrados = funcionarios_ativos
        else:
            funcionarios_filtrados = filtro_mentor.filtrar_funcionarios_por_mentor(email_mentor, funcionarios_ativos)
        
        return jsonify([f.to_dict() for f in funcionarios_filtrados]), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500

@funcionarios_bp.route('/funcionarios', methods=['POST'])
def criar_funcionario():
    """Cria um novo funcionário"""
    try:
        dados = request.get_json()
        
        # Validação básica
        if not dados.get('nome'):
            return jsonify({'erro': 'Nome é obrigatório'}), 400
        
        # Verificar se email já existe
        if dados.get('email'):
            funcionario_existente = Funcionario.query.filter_by(email=dados['email']).first()
            if funcionario_existente:
                return jsonify({'erro': 'Email já cadastrado'}), 400
        
        funcionario = Funcionario(
            nome=dados['nome'],
            cargo=dados.get('cargo'),
            funcao=dados.get('funcao'),
            departamento=dados.get('departamento'),
            email=dados.get('email'),
            foto_url=dados.get('foto_url')
        )
        
        db.session.add(funcionario)
        db.session.commit()
        
        return jsonify(funcionario.to_dict()), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500

@funcionarios_bp.route('/funcionarios/<int:funcionario_id>', methods=['GET'])
def obter_funcionario(funcionario_id):
    """Obtém um funcionário específico"""
    try:
        funcionario = Funcionario.query.get_or_404(funcionario_id)
        return jsonify(funcionario.to_dict()), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500

@funcionarios_bp.route('/funcionarios/<int:funcionario_id>', methods=['PUT'])
def atualizar_funcionario(funcionario_id):
    """Atualiza um funcionário"""
    try:
        funcionario = Funcionario.query.get_or_404(funcionario_id)
        dados = request.get_json()
        
        # Verificar se email já existe (exceto para o próprio funcionário)
        if dados.get('email') and dados['email'] != funcionario.email:
            funcionario_existente = Funcionario.query.filter_by(email=dados['email']).first()
            if funcionario_existente:
                return jsonify({'erro': 'Email já cadastrado'}), 400
        
        # Atualizar campos
        if 'nome' in dados:
            funcionario.nome = dados['nome']
        if 'cargo' in dados:
            funcionario.cargo = dados['cargo']
        if 'funcao' in dados:
            funcionario.funcao = dados['funcao']
        if 'departamento' in dados:
            funcionario.departamento = dados['departamento']
        if 'email' in dados:
            funcionario.email = dados['email']
        if 'foto_url' in dados:
            funcionario.foto_url = dados['foto_url']
        
        db.session.commit()
        
        return jsonify(funcionario.to_dict()), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500

@funcionarios_bp.route('/funcionarios/<int:funcionario_id>', methods=['DELETE'])
def desativar_funcionario(funcionario_id):
    """Desativa um funcionário (soft delete)"""
    try:
        funcionario = Funcionario.query.get_or_404(funcionario_id)
        funcionario.ativo = False
        db.session.commit()
        
        return jsonify({'mensagem': 'Funcionário desativado com sucesso'}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500

@funcionarios_bp.route('/funcionarios/departamentos', methods=['GET'])
def listar_departamentos():
    """Lista todos os departamentos únicos"""
    try:
        departamentos = db.session.query(Funcionario.departamento).filter(
            Funcionario.ativo == True,
            Funcionario.departamento.isnot(None)
        ).distinct().all()
        
        departamentos_list = [dept[0] for dept in departamentos if dept[0]]
        return jsonify(departamentos_list), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500

