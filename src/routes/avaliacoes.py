from flask import Blueprint, request, jsonify, session
from src.models.avaliacao import db, Avaliacao, DetalheAvaliacao, Funcionario, CriterioAvaliacao
from src.utils.filtros import filtro_mentor, is_super_viewer
from sqlalchemy import func, desc

avaliacoes_bp = Blueprint('avaliacoes', __name__)

@avaliacoes_bp.route('/avaliacoes', methods=['GET'])
def listar_avaliacoes():
    """Lista avaliações — todas se for super viewer, ou apenas as do mentor logado"""
    try:
        if not session.get('authenticated'):
            return jsonify({'erro': 'Não autenticado'}), 401
        
        email_mentor = session.get('user_email')
        if not email_mentor:
            return jsonify({'erro': 'Email não encontrado na sessão'}), 401
        
        avaliado_id = request.args.get('avaliado_id', type=int)
        departamento = request.args.get('departamento')
        limite = request.args.get('limite', 500, type=int)
        
        if is_super_viewer(email_mentor):
            # Sem filtro de mentor — vê tudo
            query = Avaliacao.query
        else:
            query = Avaliacao.query.filter_by(email_avaliador=email_mentor)
        
        if avaliado_id:
            query = query.filter_by(id_avaliado=avaliado_id)
        if departamento:
            query = query.join(Funcionario, Avaliacao.id_avaliado == Funcionario.id)\
                          .filter(Funcionario.departamento == departamento)
        
        avaliacoes = query.order_by(desc(Avaliacao.data_avaliacao)).limit(limite).all()
        
        return jsonify({
            'success': True,
            'avaliacoes': [a.to_dict() for a in avaliacoes],
            'total': len(avaliacoes)
        }), 200
    except Exception as e:
        return jsonify({'success': False, 'message': f'Erro ao carregar avaliações: {str(e)}'}), 500


@avaliacoes_bp.route('/avaliacoes', methods=['POST'])
def criar_avaliacao():
    """Cria uma nova avaliação"""
    try:
        # Verificar se usuário está autenticado
        if not session.get('authenticated'):
            return jsonify({'erro': 'Não autenticado'}), 401
        
        email_mentor = session.get('user_email')
        if not email_mentor:
            return jsonify({'erro': 'Email não encontrado na sessão'}), 401
        
        dados = request.get_json()
        
        # Validação básica
        if not dados.get('id_avaliado'):
            return jsonify({'erro': 'ID do avaliado é obrigatório'}), 400
        
        # VALIDAÇÃO E NORMALIZAÇÃO DA MODALIDADE - CORREÇÃO AQUI
        modalidade = dados.get('modalidade')
        if not modalidade:
            return jsonify({'erro': 'Modalidade é obrigatória'}), 400
        
        # Normalizar a modalidade para garantir consistência
        modalidade = modalidade.strip().title()
        modalidades_validas = ['Futebol', 'Multimodalidades', 'Calibrada']
        
        if modalidade not in modalidades_validas:
            return jsonify({
                'erro': f'Modalidade inválida: {modalidade}. Modalidades válidas: {", ".join(modalidades_validas)}'
            }), 400
        
        if not dados.get('detalhes'):
            return jsonify({'erro': 'Detalhes da avaliação são obrigatórios'}), 400
        
        # Verificar se funcionário existe
        avaliado = Funcionario.query.get(dados['id_avaliado'])
        if not avaliado:
            return jsonify({'erro': 'Avaliado não encontrado'}), 404
        
        # VERIFICAÇÃO DE PERMISSÃO: Mentor só pode avaliar seus próprios funcionários
        if not filtro_mentor.mentor_pode_acessar_funcionario_por_id(
            email_mentor, 
            dados['id_avaliado'], 
            [avaliado]
        ):
            return jsonify({
                'success': False,
                'message': 'Você não tem permissão para avaliar este funcionário'
            }), 403
        
        # Criar avaliação COM MODALIDADE NORMALIZADA
        avaliacao = Avaliacao(
            email_avaliador=email_mentor,
            id_avaliado=dados['id_avaliado'],
            modalidade=modalidade,  # Usar a modalidade normalizada
            comentarios_gerais=dados.get('comentarios_gerais')
        )
        
        db.session.add(avaliacao)
        db.session.flush()
        
        # Criar detalhes da avaliação
        for detalhe_data in dados['detalhes']:
            criterio = CriterioAvaliacao.query.get(detalhe_data['id_criterio'])
            if not criterio:
                return jsonify({'erro': f'Critério {detalhe_data["id_criterio"]} não encontrado'}), 404
            
            detalhe = DetalheAvaliacao(
                id_avaliacao=avaliacao.id,
                id_criterio=detalhe_data['id_criterio'],
                pontuacao=detalhe_data['pontuacao'],
                comentario=detalhe_data.get('comentario')
            )
            db.session.add(detalhe)
        
        # Calcular pontuação geral (média das pontuações)
        db.session.flush()
        total_pontos = sum(detalhe_data['pontuacao'] for detalhe_data in dados['detalhes'])
        avaliacao.pontuacao_geral = total_pontos / len(dados['detalhes'])
        
        db.session.commit()
        
        return jsonify({
            'success': True,
            'message': 'Avaliação criada com sucesso',
            'avaliacao': avaliacao.to_dict()
        }), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({
            'success': False,
            'message': f'Erro ao salvar avaliação: {str(e)}'
        }), 500

@avaliacoes_bp.route('/avaliacoes/<int:avaliacao_id>', methods=['GET'])
def obter_avaliacao(avaliacao_id):
    """Obtém uma avaliação específica"""
    try:
        avaliacao = Avaliacao.query.get_or_404(avaliacao_id)
        return jsonify(avaliacao.to_dict()), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500

@avaliacoes_bp.route('/avaliacoes/<int:avaliacao_id>', methods=['PUT'])
def atualizar_avaliacao(avaliacao_id):
    """Atualiza uma avaliação"""
    try:
        avaliacao = Avaliacao.query.get_or_404(avaliacao_id)
        dados = request.get_json()
        
        # Atualizar comentários gerais
        if 'comentarios_gerais' in dados:
            avaliacao.comentarios_gerais = dados['comentarios_gerais']
        
        # Atualizar detalhes se fornecidos
        if 'detalhes' in dados:
            # Atualizar cada detalhe existente ou criar novos
            for detalhe_data in dados['detalhes']:
                try:
                    pontuacao = int(float(detalhe_data.get('pontuacao', 0)))
                    
                    if 'id' in detalhe_data:
                        # Atualizar detalhe existente
                        detalhe = DetalheAvaliacao.query.get(detalhe_data['id'])
                        if detalhe and detalhe.id_avaliacao == avaliacao_id:
                            detalhe.pontuacao = pontuacao
                            if 'comentario' in detalhe_data:
                                detalhe.comentario = detalhe_data['comentario']
                    elif 'id_criterio' in detalhe_data:
                        # Criar novo detalhe
                        id_crit = int(detalhe_data['id_criterio'])
                        # Verificar se o critério existe
                        criterio = CriterioAvaliacao.query.get(id_crit)
                        if criterio:
                            novo_detalhe = DetalheAvaliacao(
                                id_avaliacao=avaliacao_id,
                                id_criterio=id_crit,
                                pontuacao=pontuacao,
                                comentario=detalhe_data.get('comentario')
                            )
                            db.session.add(novo_detalhe)
                except (ValueError, TypeError):
                    continue
            
            # Recalcular pontuação geral após atualizar detalhes
            db.session.flush()
            # Certificar que recalculamos com base em todos os detalhes (existentes + novos)
            total_pontos = db.session.query(func.sum(DetalheAvaliacao.pontuacao)).filter_by(id_avaliacao=avaliacao_id).scalar()
            total_detalhes = db.session.query(func.count(DetalheAvaliacao.id)).filter_by(id_avaliacao=avaliacao_id).scalar()
            if total_detalhes and total_detalhes > 0:
                avaliacao.pontuacao_geral = total_pontos / total_detalhes
        
        # Se apenas pontuacao_geral foi enviada (sem detalhes), atualizar diretamente
        elif 'pontuacao_geral' in dados:
            avaliacao.pontuacao_geral = float(dados['pontuacao_geral'])
        
        db.session.commit()
        
        return jsonify({
            'success': True,
            'message': 'Avaliação atualizada com sucesso',
            'avaliacao': avaliacao.to_dict()
        }), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({
            'success': False,
            'erro': str(e)
        }), 500

@avaliacoes_bp.route('/avaliacoes/<int:avaliacao_id>', methods=['DELETE'])
def excluir_avaliacao(avaliacao_id):
    """Exclui uma avaliação"""
    try:
        avaliacao = Avaliacao.query.get_or_404(avaliacao_id)
        db.session.delete(avaliacao)
        db.session.commit()
        
        return jsonify({'mensagem': 'Avaliação excluída com sucesso'}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': str(e)}), 500

@avaliacoes_bp.route('/avaliacoes/estatisticas', methods=['GET'])
def obter_estatisticas():
    """Obtém estatísticas gerais das avaliações"""
    try:
        # Total de avaliações
        total_avaliacoes = Avaliacao.query.count()
        
        # Média geral de pontuação
        media_geral = db.session.query(func.avg(Avaliacao.pontuacao_geral)).scalar()
        
        # Avaliações por departamento
        avaliacoes_por_dept = db.session.query(
            Funcionario.departamento,
            func.count(Avaliacao.id).label('total'),
            func.avg(Avaliacao.pontuacao_geral).label('media')
        ).join(Funcionario, Avaliacao.id_avaliado == Funcionario.id)\
         .group_by(Funcionario.departamento)\
         .all()
        
        # Top 5 funcionários com melhor avaliação
        top_funcionarios = db.session.query(
            Funcionario.nome,
            func.avg(Avaliacao.pontuacao_geral).label('media_pontuacao'),
            func.count(Avaliacao.id).label('total_avaliacoes')
        ).join(Avaliacao, Funcionario.id == Avaliacao.id_avaliado)\
         .group_by(Funcionario.id, Funcionario.nome)\
         .order_by(desc('media_pontuacao'))\
         .limit(5).all()
        
        return jsonify({
            'total_avaliacoes': total_avaliacoes,
            'media_geral': round(media_geral, 2) if media_geral else 0,
            'avaliacoes_por_departamento': [
                {
                    'departamento': dept,
                    'total': total,
                    'media': round(media, 2) if media else 0
                }
                for dept, total, media in avaliacoes_por_dept
            ],
            'top_funcionarios': [
                {
                    'nome': nome,
                    'media_pontuacao': round(media, 2) if media else 0,
                    'total_avaliacoes': total
                }
                for nome, media, total in top_funcionarios
            ]
        }), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500

@avaliacoes_bp.route('/avaliacoes/por_criterio', methods=['GET'])
def estatisticas_por_criterio():
    """
    Gera estatísticas por funcionário, por critério,
    mostrando as médias por modalidade (Futebol, Multimodalidades) e a média final.
    """
    try:
        # Buscar todos os critérios
        criterios = CriterioAvaliacao.query.order_by(CriterioAvaliacao.ordem).all()
        nomes_criterios = [c.nome for c in criterios]

        # Buscar todos os funcionários que foram avaliados
        funcionarios = db.session.query(Funcionario).join(Avaliacao, Funcionario.id == Avaliacao.id_avaliado).distinct().all()

        resultado = []

        for funcionario in funcionarios:
            criterios_data = {}
            for criterio in criterios:
                # Calcular médias separadas para cada modalidade
                medias_modalidade = {}
                modalidades = ['Futebol', 'Multimodalidades']

                for modalidade in modalidades:
                    media = (
                        db.session.query(func.avg(DetalheAvaliacao.pontuacao))
                        .join(Avaliacao, DetalheAvaliacao.id_avaliacao == Avaliacao.id)
                        .filter(
                            Avaliacao.id_avaliado == funcionario.id,
                            Avaliacao.modalidade == modalidade,
                            DetalheAvaliacao.id_criterio == criterio.id
                        )
                        .scalar()
                    )
                    medias_modalidade[modalidade] = float(media) if media is not None else None

                # Calcular média final (ignorando None)
                valores = [v for v in medias_modalidade.values() if v is not None]
                media_final = sum(valores) / len(valores) if valores else None

                criterios_data[criterio.nome] = {
                    "Futebol": medias_modalidade['Futebol'],
                    "Multimodalidades": medias_modalidade['Multimodalidades'],
                    "Final": media_final
                }

            resultado.append({
                "funcionario": funcionario.nome,
                "criterios": criterios_data
            })

        return jsonify({
            'success': True,
            'data': resultado
        }), 200

    except Exception as e:
        return jsonify({
            'success': False,
            'message': f'Erro ao gerar estatísticas: {str(e)}'
        }), 500
