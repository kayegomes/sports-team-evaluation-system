from flask import Blueprint, request, jsonify, session
from src.models.avaliacao import db, Avaliacao, DetalheAvaliacao, Funcionario, CriterioAvaliacao, Dossie
from src.utils.filtros import filtro_mentor
from sqlalchemy import func, desc
import json
import os

admin_bp = Blueprint('admin', __name__)

# Email do admin (pode ser expandido para lista ou config futura)
ADMIN_EMAIL = 'admin@empresa.com'

def is_admin():
    """Verifica se o usuÃ¡rio logado Ã© admin"""
    return session.get('user_email') == ADMIN_EMAIL and session.get('authenticated')

def require_admin(f):
    """Decorator para rotas que exigem admin"""
    from functools import wraps
    @wraps(f)
    def decorated(*args, **kwargs):
        if not is_admin():
            return jsonify({'erro': 'Acesso negado. Apenas administradores.'}), 403
        return f(*args, **kwargs)
    return decorated


@admin_bp.route('/admin/overview', methods=['GET'])
@require_admin
def overview():
    """VisÃ£o geral do sistema: todos os mentores, funcionÃ¡rios e status de avaliaÃ§Ãµes"""
    try:
        # Carregar mapeamento de mentores
        mapeamento_path = os.path.join(
            os.path.dirname(__file__), '..', '..', 'mapeamento_mentores.json'
        )
        with open(mapeamento_path, 'r', encoding='utf-8') as f:
            mapeamento = json.load(f)

        todos_funcionarios = Funcionario.query.filter_by(ativo=True).all()
        todas_avaliacoes = Avaliacao.query.filter(
            Avaliacao.modalidade != 'CALIBRADA'
        ).all()
        todos_dossies = Dossie.query.all()

        # Map: id_funcionario -> lista de emails dos avaliadores
        avaliacoes_por_func = {}
        for av in todas_avaliacoes:
            if av.id_avaliado not in avaliacoes_por_func:
                avaliacoes_por_func[av.id_avaliado] = []
            if av.email_avaliador not in avaliacoes_por_func[av.id_avaliado]:
                avaliacoes_por_func[av.id_avaliado].append(av.email_avaliador)

        # Total de avaliaÃ§Ãµes por funcionÃ¡rio (excluindo CALIBRADA)
        total_av_por_func = {}
        for av in todas_avaliacoes:
            total_av_por_func[av.id_avaliado] = total_av_por_func.get(av.id_avaliado, 0) + 1

        # Dossies por funcionÃ¡rio
        dossies_por_func = {}
        for d in todos_dossies:
            dossies_por_func[d.id_funcionario] = dossies_por_func.get(d.id_funcionario, 0) + 1

        # Resumo por mentor
        mentores_resumo = []
        for email_mentor, funcionarios_mapeados in mapeamento.items():
            ids_mapeados = [f['id'] for f in funcionarios_mapeados]

            avaliados = []
            pendentes = []

            for func_map in funcionarios_mapeados:
                fid = func_map['id']
                avaliadores = avaliacoes_por_func.get(fid, [])
                foi_avaliado_por_este_mentor = email_mentor in avaliadores
                total_avs = total_av_por_func.get(fid, 0)
                total_dos = dossies_por_func.get(fid, 0)

                entry = {
                    'id': fid,
                    'nome': func_map['nome'],
                    'cargo': func_map.get('cargo', '-'),
                    'departamento': func_map.get('departamento', '-'),
                    'total_avaliacoes': total_avs,
                    'total_dossies': total_dos,
                    'avaliadores': avaliadores
                }

                if foi_avaliado_por_este_mentor:
                    avaliados.append(entry)
                else:
                    pendentes.append(entry)

            mentores_resumo.append({
                'email': email_mentor,
                'nome_exibicao': email_mentor.split('@')[0].replace('.', ' ').title(),
                'total_funcionarios': len(funcionarios_mapeados),
                'total_avaliados': len(avaliados),
                'total_pendentes': len(pendentes),
                'avaliados': avaliados,
                'pendentes': pendentes
            })

        # EstatÃ­sticas globais
        total_funcionarios = len(todos_funcionarios)
        funcionarios_com_avaliacao = len(avaliacoes_por_func)
        funcionarios_sem_avaliacao = total_funcionarios - funcionarios_com_avaliacao

        return jsonify({
            'success': True,
            'estatisticas_globais': {
                'total_funcionarios': total_funcionarios,
                'funcionarios_avaliados': funcionarios_com_avaliacao,
                'funcionarios_pendentes': funcionarios_sem_avaliacao,
                'total_avaliacoes': len(todas_avaliacoes),
                'total_dossies': len(todos_dossies),
                'total_mentores': len(mapeamento)
            },
            'mentores': mentores_resumo
        }), 200

    except Exception as e:
        return jsonify({'erro': str(e)}), 500


@admin_bp.route('/admin/avaliacoes', methods=['GET'])
@require_admin
def listar_todas_avaliacoes():
    """Lista todas as avaliaÃ§Ãµes do sistema (com filtros opcionais)"""
    try:
        mentor_email = request.args.get('mentor')
        funcionario_id = request.args.get('funcionario_id', type=int)
        modalidade = request.args.get('modalidade')

        query = Avaliacao.query.filter(Avaliacao.modalidade != 'CALIBRADA')

        if mentor_email:
            query = query.filter(Avaliacao.email_avaliador == mentor_email)
        if funcionario_id:
            query = query.filter(Avaliacao.id_avaliado == funcionario_id)
        if modalidade:
            query = query.filter(func.upper(Avaliacao.modalidade) == modalidade.upper())

        avaliacoes = query.order_by(desc(Avaliacao.data_avaliacao)).limit(200).all()

        result = []
        for av in avaliacoes:
            func_obj = Funcionario.query.get(av.id_avaliado)
            d = av.to_dict()
            d['funcionario_nome'] = func_obj.nome if func_obj else 'Desconhecido'
            d['funcionario_cargo'] = func_obj.cargo if func_obj else '-'
            result.append(d)

        return jsonify({'success': True, 'avaliacoes': result, 'total': len(result)}), 200

    except Exception as e:
        return jsonify({'erro': str(e)}), 500


@admin_bp.route('/admin/dossies', methods=['GET'])
@require_admin
def listar_todos_dossies():
    """Lista todos os histÃ³ricos do sistema"""
    try:
        mentor_email = request.args.get('mentor')
        funcionario_id = request.args.get('funcionario_id', type=int)

        query = Dossie.query
        if funcionario_id:
            query = query.filter(Dossie.id_funcionario == funcionario_id)
        if mentor_email:
            query = query.filter(Dossie.email_mentor == mentor_email)

        dossies = query.order_by(desc(Dossie.data_evento)).limit(200).all()

        result = []
        for d in dossies:
            func_obj = Funcionario.query.get(d.id_funcionario)
            item = d.to_dict()
            item['funcionario_nome'] = func_obj.nome if func_obj else 'Desconhecido'
            result.append(item)

        return jsonify({'success': True, 'dossies': result, 'total': len(result)}), 200

    except Exception as e:
        return jsonify({'erro': str(e)}), 500

