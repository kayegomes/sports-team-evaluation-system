from flask import Blueprint, request, jsonify, session
from src.models.avaliacao import db, Avaliacao, DetalheAvaliacao, Funcionario, CriterioAvaliacao
from sqlalchemy import func, desc, asc, case
from datetime import datetime, timedelta
from src.utils.filtros import filtro_mentor, is_super_viewer

relatorios_bp = Blueprint('relatorios', __name__)

@relatorios_bp.route('/relatorios/ranking', methods=['GET'])
def ranking_geral():
    """Ranking geral — sem filtro de mentor para super viewers, filtrado para os demais"""
    try:
        if not session.get('authenticated') or not session.get('user_email'):
            return jsonify({'erro': 'Não autenticado'}), 401
            
        email_mentor = session.get('user_email')
        
        departamento = request.args.get('departamento')
        periodo = request.args.get('periodo', 'todos')
        
        # Filtro de data
        query_base = Avaliacao.query
        if periodo == '30dias':
            data_limite = datetime.utcnow() - timedelta(days=30)
            query_base = query_base.filter(Avaliacao.data_avaliacao >= data_limite)
        elif periodo == '90dias':
            data_limite = datetime.utcnow() - timedelta(days=90)
            query_base = query_base.filter(Avaliacao.data_avaliacao >= data_limite)
        elif periodo == '1ano':
            data_limite = datetime.utcnow() - timedelta(days=365)
            query_base = query_base.filter(Avaliacao.data_avaliacao >= data_limite)
        
        funcionarios_ativos = Funcionario.query.filter_by(ativo=True).all()
        
        # Super viewers veem todos; mentores normais veem apenas seus funcionários
        if is_super_viewer(email_mentor):
            ids_permitidos = [f.id for f in funcionarios_ativos]
        else:
            ids_permitidos = filtro_mentor.obter_ids_funcionarios_mentor(email_mentor, funcionarios_ativos)
        
        if not ids_permitidos:
            return jsonify({
                'ranking': [],
                'grafico_comparativo': {'labels': [], 'futebol': [], 'multimodalidades': []},
                'estatisticas': {'total_funcionarios': 0, 'media_geral_ranking': 0, 'media_futebol_geral': 0, 'media_multimodal_geral': 0},
                'filtros': {'departamento': departamento, 'periodo': periodo}
            }), 200

        # Subquery para médias por modalidade
        modalidades_query = db.session.query(
            Avaliacao.id_avaliado,
            Avaliacao.modalidade,
            func.avg(Avaliacao.pontuacao_geral).label('media_modalidade')
        ).filter(Avaliacao.id.in_([av.id for av in query_base.all()]))\
         .filter(Avaliacao.id_avaliado.in_(ids_permitidos))\
         .group_by(Avaliacao.id_avaliado, Avaliacao.modalidade)\
         .subquery()
        
        # Query principal para ranking
        query = db.session.query(
            Funcionario.id,
            Funcionario.nome,
            Funcionario.departamento,
            Funcionario.foto_url,
            func.avg(Avaliacao.pontuacao_geral).label('media_geral'),
            func.count(Avaliacao.id).label('total_avaliacoes'),
            # Média Futebol
            func.max(case(
                (func.upper(modalidades_query.c.modalidade) == 'FUTEBOL', modalidades_query.c.media_modalidade)
            )).label('media_futebol'),
            func.max(case(
                (func.upper(modalidades_query.c.modalidade) == 'MULTIMODALIDADES', modalidades_query.c.media_modalidade)
            )).label('media_multimodalidades')
                    ).join(Avaliacao, Funcionario.id == Avaliacao.id_avaliado)\
                    .outerjoin(modalidades_query, modalidades_query.c.id_avaliado == Funcionario.id)\
                    .filter(Funcionario.id.in_(ids_permitidos))
        
        # Aplicar filtros
        if departamento:
            query = query.filter(Funcionario.departamento == departamento)
        
        query = query.filter(Funcionario.ativo == True)\
                    .group_by(Funcionario.id, Funcionario.nome, Funcionario.departamento, Funcionario.foto_url)\
                    .having(func.count(Avaliacao.id) >= 1)\
                    .order_by(desc('media_geral'))
        
        resultados = query.all()
        
        # Processar resultados
        ranking = []
        for idx, (id, nome, depto, foto, media_geral, total_av, media_futebol, media_multimodal) in enumerate(resultados, 1):
            ranking.append({
                'posicao': idx,
                'id': id,
                'nome': nome,
                'departamento': depto,
                'foto_url': foto,
                'media_geral': round(media_geral, 2) if media_geral else 0,
                'total_avaliacoes': total_av,
                'media_futebol': round(media_futebol, 2) if media_futebol else None,
                'media_multimodalidades': round(media_multimodal, 2) if media_multimodal else None
            })
        
        # Dados para o gráfico comparativo
        dados_grafico = {
            'labels': [f'{idx}º - {func["nome"]}' for idx, func in enumerate(ranking[:10], 1)],
            'futebol': [func['media_futebol'] or 0 for func in ranking[:10]],
            'multimodalidades': [func['media_multimodalidades'] or 0 for func in ranking[:10]]
        }
        
        # Estatísticas gerais do ranking
        estatisticas = {
            'total_funcionarios': len(ranking),
            'media_geral_ranking': round(sum(func['media_geral'] for func in ranking) / len(ranking), 2) if ranking else 0,
            'media_futebol_geral': round(sum(func['media_futebol'] or 0 for func in ranking) / len([f for f in ranking if f['media_futebol']]), 2) if any(f['media_futebol'] for f in ranking) else 0,
            'media_multimodal_geral': round(sum(func['media_multimodalidades'] or 0 for func in ranking) / len([f for f in ranking if f['media_multimodalidades']]), 2) if any(f['media_multimodalidades'] for f in ranking) else 0
        }
        
        return jsonify({
            'ranking': ranking,
            'grafico_comparativo': dados_grafico,
            'estatisticas': estatisticas,
            'filtros': {
                'departamento': departamento,
                'periodo': periodo
            }
        }), 200
        
    except Exception as e:
        return jsonify({'erro': str(e)}), 500

@relatorios_bp.route('/relatorios/ranking-departamento', methods=['GET'])
def ranking_departamento():
    """Ranking por departamento específico"""
    try:
        departamento = request.args.get('departamento')
        if not departamento:
            return jsonify({'erro': 'Departamento não especificado'}), 400
        
        # Verificar se departamento existe
        dept_existe = Funcionario.query.filter_by(departamento=departamento).first()
        if not dept_existe:
            return jsonify({'erro': 'Departamento não encontrado'}), 404
        
        return ranking_geral()
        
    except Exception as e:
        return jsonify({'erro': str(e)}), 500

@relatorios_bp.route('/relatorios/comparativo-modalidades', methods=['GET'])
def comparativo_modalidades():
    """Dados específicos para gráfico comparativo entre modalidades"""
    try:
        # Médias gerais por modalidade
        medias_modalidades = db.session.query(
            Avaliacao.modalidade,
            func.avg(Avaliacao.pontuacao_geral).label('media'),
            func.count(Avaliacao.id).label('total_avaliacoes')
        ).group_by(Avaliacao.modalidade).all()
        
        # Médias por critério e modalidade
        medias_criterios = db.session.query(
            CriterioAvaliacao.nome,
            Avaliacao.modalidade,
            func.avg(DetalheAvaliacao.pontuacao).label('media')
        ).join(DetalheAvaliacao, DetalheAvaliacao.id_criterio == CriterioAvaliacao.id)\
         .join(Avaliacao, DetalheAvaliacao.id_avaliacao == Avaliacao.id)\
         .group_by(CriterioAvaliacao.nome, Avaliacao.modalidade)\
         .order_by(CriterioAvaliacao.nome)\
         .all()
        
        # Estruturar dados para gráfico
        criterios = list(set([c[0] for c in medias_criterios]))
        dados_criterios = {
            'labels': criterios,
            'futebol': [],
            'multimodalidades': []
        }
        
        for criterio in criterios:
            media_futebol = next((c[2] for c in medias_criterios if c[0] == criterio and c[1] == 'Futebol'), 0)
            media_multimodal = next((c[2] for c in medias_criterios if c[0] == criterio and c[1] == 'Multimodalidades'), 0)
            
            dados_criterios['futebol'].append(round(media_futebol, 2))
            dados_criterios['multimodalidades'].append(round(media_multimodal, 2))
        
        return jsonify({
            'medias_gerais': [
                {
                    'modalidade': modalidade,
                    'media': round(media, 2),
                    'total_avaliacoes': total
                }
                for modalidade, media, total in medias_modalidades
            ],
            'comparativo_criterios': dados_criterios
        }), 200
        
    except Exception as e:
        return jsonify({'erro': str(e)}), 500

@relatorios_bp.route('/relatorios/funcionario/<int:funcionario_id>', methods=['GET'])
def relatorio_funcionario(funcionario_id):
    """Relatório detalhado de um funcionário específico - Filtrado por Mentor"""
    try:
        # Verificar se usuário está autenticado
        if not session.get('authenticated') or not session.get('user_email'):
            return jsonify({'erro': 'Não autenticado'}), 401
            
        email_mentor = session.get('user_email')
        
        funcionario = Funcionario.query.get_or_404(funcionario_id)
        
        # Verificar se mentor tem acesso a este funcionário
        if not filtro_mentor.mentor_pode_acessar_funcionario_por_id(email_mentor, funcionario_id, [funcionario]):
            return jsonify({'erro': 'Acesso negado. Este funcionário não está sob sua responsabilidade.'}), 403
            
        # Buscar todas as avaliações do funcionário
        avaliacoes = Avaliacao.query.filter_by(id_avaliado=funcionario_id)\
                                   .order_by(desc(Avaliacao.data_avaliacao)).all()
        
        if not avaliacoes:
            return jsonify({
                'funcionario': funcionario.to_dict(),
                'total_avaliacoes': 0,
                'media_geral': 0,
                'evolucao': [],
                'pontos_fortes': [],
                'areas_melhoria': [],
                'avaliacoes': []
            }), 200
        
        # Calcular estatísticas
        pontuacoes = [av.pontuacao_geral for av in avaliacoes if av.pontuacao_geral]
        media_geral = sum(pontuacoes) / len(pontuacoes) if pontuacoes else 0
        
        # Evolução temporal (últimas 6 avaliações)
        evolucao = []
        for av in avaliacoes[:6]:
            evolucao.append({
                'data': av.data_avaliacao.strftime('%Y-%m-%d'),
                'pontuacao': av.pontuacao_geral,
                'avaliador': av.avaliador.nome
            })
        evolucao.reverse()  # Ordem cronológica
        
        # Análise por critérios (média de cada critério)
        criterios_stats = db.session.query(
            CriterioAvaliacao.nome,
            CriterioAvaliacao.id,
            func.avg(DetalheAvaliacao.pontuacao).label('media'),
            func.count(DetalheAvaliacao.id).label('total')
        ).join(DetalheAvaliacao)\
         .join(Avaliacao)\
         .filter(Avaliacao.id_avaliado == funcionario_id)\
         .group_by(CriterioAvaliacao.id, CriterioAvaliacao.nome)\
         .all()
        
        # Identificar pontos fortes (critérios com média >= 4.0)
        pontos_fortes = []
        areas_melhoria = []
        
        for nome, criterio_id, media, total in criterios_stats:
            if media >= 4.0:
                pontos_fortes.append({
                    'criterio': nome,
                    'media': round(media, 2),
                    'total_avaliacoes': total
                })
            elif media < 3.5:
                areas_melhoria.append({
                    'criterio': nome,
                    'media': round(media, 2),
                    'total_avaliacoes': total
                })
        
        # Ordenar por média
        pontos_fortes.sort(key=lambda x: x['media'], reverse=True)
        areas_melhoria.sort(key=lambda x: x['media'])
        
        # Comentários mais recentes
        comentarios_recentes = []
        for av in avaliacoes[:3]:  # Últimas 3 avaliações
            if av.comentarios_gerais:
                comentarios_recentes.append({
                    'data': av.data_avaliacao.strftime('%Y-%m-%d'),
                    'avaliador': av.avaliador.nome,
                    'comentario': av.comentarios_gerais
                })
        
        return jsonify({
            'funcionario': funcionario.to_dict(),
            'total_avaliacoes': len(avaliacoes),
            'media_geral': round(media_geral, 2),
            'evolucao': evolucao,
            'pontos_fortes': pontos_fortes,
            'areas_melhoria': areas_melhoria,
            'comentarios_recentes': comentarios_recentes,
            'criterios_detalhados': [
                {
                    'criterio': nome,
                    'media': round(media, 2),
                    'total_avaliacoes': total
                }
                for nome, _, media, total in criterios_stats
            ]
        }), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500

@relatorios_bp.route('/relatorios/departamento/<departamento>', methods=['GET'])
def relatorio_departamento(departamento):
    """Relatório por departamento - Filtrado por Mentor"""
    try:
        # Verificar se usuário está autenticado
        if not session.get('authenticated') or not session.get('user_email'):
            return jsonify({'erro': 'Não autenticado'}), 401
            
        email_mentor = session.get('user_email')
        
        # Funcionários do departamento pertencentes ao mentor
        funcionarios_ativos = Funcionario.query.filter_by(departamento=departamento, ativo=True).all()
        funcionarios = filtro_mentor.filtrar_funcionarios_por_mentor(email_mentor, funcionarios_ativos)
        
        if not funcionarios:
            return jsonify({'erro': 'Nenhum funcionário encontrado neste departamento sob sua responsabilidade'}), 404
        
        funcionarios_ids = [f.id for f in funcionarios]
        
        # Estatísticas do departamento
        avaliacoes = Avaliacao.query.filter(Avaliacao.id_avaliado.in_(funcionarios_ids)).all()
        
        if not avaliacoes:
            return jsonify({
                'departamento': departamento,
                'total_funcionarios': len(funcionarios),
                'total_avaliacoes': 0,
                'media_departamento': 0,
                'ranking_funcionarios': [],
                'criterios_departamento': []
            }), 200
        
        # Média do departamento
        pontuacoes = [av.pontuacao_geral for av in avaliacoes if av.pontuacao_geral]
        media_departamento = sum(pontuacoes) / len(pontuacoes) if pontuacoes else 0
        
        # Ranking de funcionários
        ranking = db.session.query(
            Funcionario.nome,
            Funcionario.id,
            func.avg(Avaliacao.pontuacao_geral).label('media'),
            func.count(Avaliacao.id).label('total_avaliacoes')
        ).join(Avaliacao, Funcionario.id == Avaliacao.id_avaliado)\
         .filter(Funcionario.departamento == departamento)\
         .group_by(Funcionario.id, Funcionario.nome)\
         .order_by(desc('media'))\
         .all()
        
        # Análise por critérios do departamento
        criterios_dept = db.session.query(
            CriterioAvaliacao.nome,
            func.avg(DetalheAvaliacao.pontuacao).label('media')
        ).join(DetalheAvaliacao)\
         .join(Avaliacao)\
         .join(Funcionario, Avaliacao.id_avaliado == Funcionario.id)\
         .filter(Funcionario.departamento == departamento)\
         .group_by(CriterioAvaliacao.nome)\
         .order_by(desc('media'))\
         .all()
        
        return jsonify({
            'departamento': departamento,
            'total_funcionarios': len(funcionarios),
            'total_avaliacoes': len(avaliacoes),
            'media_departamento': round(media_departamento, 2),
            'ranking_funcionarios': [
                {
                    'nome': nome,
                    'id': func_id,
                    'media': round(media, 2) if media else 0,
                    'total_avaliacoes': total
                }
                for nome, func_id, media, total in ranking
            ],
            'criterios_departamento': [
                {
                    'criterio': nome,
                    'media': round(media, 2)
                }
                for nome, media in criterios_dept
            ]
        }), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500

@relatorios_bp.route('/relatorios/geral', methods=['GET'])
def relatorio_geral():
    """Relatório geral da empresa"""
    try:
        # Parâmetros opcionais
        periodo = request.args.get('periodo', 'todos')  # todos, 30dias, 90dias, 1ano
        
        # Filtro de data
        query_base = Avaliacao.query
        if periodo == '30dias':
            data_limite = datetime.utcnow() - timedelta(days=30)
            query_base = query_base.filter(Avaliacao.data_avaliacao >= data_limite)
        elif periodo == '90dias':
            data_limite = datetime.utcnow() - timedelta(days=90)
            query_base = query_base.filter(Avaliacao.data_avaliacao >= data_limite)
        elif periodo == '1ano':
            data_limite = datetime.utcnow() - timedelta(days=365)
            query_base = query_base.filter(Avaliacao.data_avaliacao >= data_limite)
        
        # Estatísticas gerais
        total_avaliacoes = query_base.count()
        total_funcionarios = Funcionario.query.filter_by(ativo=True).count()
        
        # Média geral
        media_geral = db.session.query(func.avg(Avaliacao.pontuacao_geral))\
                                .filter(Avaliacao.id.in_([av.id for av in query_base.all()]))\
                                .scalar()
        
        # Distribuição de pontuações
        distribuicao = {
            'excelente': query_base.filter(Avaliacao.pontuacao_geral >= 4.5).count(),
            'bom': query_base.filter(Avaliacao.pontuacao_geral >= 3.5, Avaliacao.pontuacao_geral < 4.5).count(),
            'regular': query_base.filter(Avaliacao.pontuacao_geral >= 2.5, Avaliacao.pontuacao_geral < 3.5).count(),
            'ruim': query_base.filter(Avaliacao.pontuacao_geral < 2.5).count()
        }
        
        # Ranking por departamento
        ranking_departamentos = db.session.query(
            Funcionario.departamento,
            func.avg(Avaliacao.pontuacao_geral).label('media'),
            func.count(Avaliacao.id).label('total_avaliacoes')
        ).join(Funcionario, Avaliacao.id_avaliado == Funcionario.id)\
         .filter(Avaliacao.id.in_([av.id for av in query_base.all()]))\
         .group_by(Funcionario.departamento)\
         .order_by(desc('media'))\
         .all()
        
        # Top 10 funcionários
        top_funcionarios = db.session.query(
            Funcionario.nome,
            Funcionario.departamento,
            func.avg(Avaliacao.pontuacao_geral).label('media'),
            func.count(Avaliacao.id).label('total_avaliacoes')
        ).join(Avaliacao, Funcionario.id == Avaliacao.id_avaliado)\
         .filter(Avaliacao.id.in_([av.id for av in query_base.all()]))\
         .group_by(Funcionario.id, Funcionario.nome, Funcionario.departamento)\
         .order_by(desc('media'))\
         .limit(10).all()
        
        # Evolução temporal (últimos 6 meses)
        evolucao_mensal = []
        for i in range(6):
            data_inicio = datetime.utcnow().replace(day=1) - timedelta(days=30*i)
            data_fim = data_inicio + timedelta(days=30)
            
            avaliacoes_mes = Avaliacao.query.filter(
                Avaliacao.data_avaliacao >= data_inicio,
                Avaliacao.data_avaliacao < data_fim
            ).all()
            
            if avaliacoes_mes:
                media_mes = sum(av.pontuacao_geral for av in avaliacoes_mes if av.pontuacao_geral) / len(avaliacoes_mes)
                evolucao_mensal.append({
                    'mes': data_inicio.strftime('%Y-%m'),
                    'media': round(media_mes, 2),
                    'total_avaliacoes': len(avaliacoes_mes)
                })
        
        evolucao_mensal.reverse()  # Ordem cronológica
        
        return jsonify({
            'periodo': periodo,
            'total_avaliacoes': total_avaliacoes,
            'total_funcionarios': total_funcionarios,
            'media_geral': round(media_geral, 2) if media_geral else 0,
            'distribuicao_pontuacoes': distribuicao,
            'ranking_departamentos': [
                {
                    'departamento': dept,
                    'media': round(media, 2) if media else 0,
                    'total_avaliacoes': total
                }
                for dept, media, total in ranking_departamentos
            ],
            'top_funcionarios': [
                {
                    'nome': nome,
                    'departamento': dept,
                    'media': round(media, 2) if media else 0,
                    'total_avaliacoes': total
                }
                for nome, dept, media, total in top_funcionarios
            ],
            'evolucao_mensal': evolucao_mensal
        }), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500

@relatorios_bp.route('/relatorios/insights', methods=['GET'])
def insights_gerais():
    """Insights e recomendações baseados nos dados"""
    try:
        insights = []
        
        # Insight 1: Critérios com menor pontuação geral
        criterios_baixos = db.session.query(
            CriterioAvaliacao.nome,
            func.avg(DetalheAvaliacao.pontuacao).label('media')
        ).join(DetalheAvaliacao)\
         .group_by(CriterioAvaliacao.nome)\
         .having(func.avg(DetalheAvaliacao.pontuacao) < 3.0)\
         .order_by(asc('media'))\
         .all()
        
        if criterios_baixos:
            insights.append({
                'tipo': 'area_melhoria',
                'titulo': 'Critérios que precisam de atenção',
                'descricao': f'Os critérios {", ".join([c[0] for c in criterios_baixos[:3]])} apresentam as menores pontuações médias.',
                'recomendacao': 'Considere programas de treinamento específicos para essas competências.'
            })
        
        # Insight 2: Departamentos com maior variação
        variacao_dept = db.session.query(
            Funcionario.departamento,
            func.avg(Avaliacao.pontuacao_geral).label('media'),
            func.count(Avaliacao.id).label('total')
        ).join(Avaliacao, Funcionario.id == Avaliacao.id_avaliado)\
         .group_by(Funcionario.departamento)\
         .having(func.count(Avaliacao.id) >= 3)\
         .all()
        
        if len(variacao_dept) > 1:
            medias = [v[1] for v in variacao_dept if v[1]]
            if medias:
                variacao = max(medias) - min(medias)
                if variacao > 1.0:
                    insights.append({
                        'tipo': 'disparidade',
                        'titulo': 'Disparidade entre departamentos',
                        'descricao': f'Existe uma diferença significativa de {variacao:.1f} pontos entre departamentos.',
                        'recomendacao': 'Analise as práticas dos departamentos com melhor desempenho para replicar em outros.'
                    })
        
        # Insight 3: Funcionários sem avaliação recente
        funcionarios_sem_avaliacao = db.session.query(Funcionario)\
            .outerjoin(Avaliacao, Funcionario.id == Avaliacao.id_avaliado)\
            .filter(Funcionario.ativo == True)\
            .group_by(Funcionario.id)\
            .having(func.max(Avaliacao.data_avaliacao) < datetime.utcnow() - timedelta(days=90))\
            .count()
        
        if funcionarios_sem_avaliacao > 0:
            insights.append({
                'tipo': 'processo',
                'titulo': 'Funcionários sem avaliação recente',
                'descricao': f'{funcionarios_sem_avaliacao} funcionários não foram avaliados nos últimos 90 dias.',
                'recomendacao': 'Estabeleça um cronograma regular de avaliações para todos os funcionários.'
            })
        
        return jsonify({'insights': insights}), 200
    except Exception as e:
        return jsonify({'erro': str(e)}), 500

@relatorios_bp.route('/relatorios/avaliacoes-por-criterio', methods=['GET'])
def relatorio_avaliacoes_por_criterio():
    """
    Retorna média das avaliações por funcionário, por critério e por modalidade,
    além da média final (considerando que nem sempre haverá as duas modalidades).
    """
    try:
        funcionario_id = request.args.get('funcionario_id', type=int)
        departamento = request.args.get('departamento')
        modalidade_filtro = request.args.get('modalidade')

        # Busca todas as avaliações
        query = db.session.query(
            Funcionario.id,
            Funcionario.nome,
            Funcionario.departamento,
            CriterioAvaliacao.nome.label('criterio_nome'),
            Avaliacao.modalidade,
            func.avg(DetalheAvaliacao.pontuacao).label('media_pontuacao')
        ).join(Avaliacao, Avaliacao.id_avaliado == Funcionario.id) \
         .join(DetalheAvaliacao, DetalheAvaliacao.id_avaliacao == Avaliacao.id) \
         .join(CriterioAvaliacao, DetalheAvaliacao.id_criterio == CriterioAvaliacao.id)

        if funcionario_id:
            query = query.filter(Funcionario.id == funcionario_id)
        if departamento:
            query = query.filter(Funcionario.departamento == departamento)
        if modalidade_filtro:
            query = query.filter(Avaliacao.modalidade == modalidade_filtro)

        query = query.group_by(Funcionario.id, Funcionario.nome, Funcionario.departamento, CriterioAvaliacao.nome, Avaliacao.modalidade)
        resultados = query.all()

        # Estrutura para montar resposta
        relatorio = {}
        for f_id, f_nome, f_depto, criterio_nome, modalidade, media_pontuacao in resultados:
            if f_id not in relatorio:
                relatorio[f_id] = {
                    'funcionario': f_nome,
                    'departamento': f_depto,
                    'criterios': {}
                }
            if criterio_nome not in relatorio[f_id]['criterios']:
                relatorio[f_id]['criterios'][criterio_nome] = {
                    'Futebol': None,
                    'Multimodalidades': None,
                    'Final': None
                }
            relatorio[f_id]['criterios'][criterio_nome][modalidade] = float(media_pontuacao)

        # Calcular coluna Final (média entre as modalidades existentes)
        for f in relatorio.values():
            for crit, notas in f['criterios'].items():
                notas_existentes = [v for k, v in notas.items() if k in ['Futebol', 'Multimodalidades'] and v is not None]
                notas['Final'] = sum(notas_existentes) / len(notas_existentes) if notas_existentes else None

        return jsonify({'success': True, 'data': list(relatorio.values())})
    except Exception as e:
        return jsonify({'success': False, 'message': f'Erro interno: {str(e)}'}), 500

@relatorios_bp.route('/relatorios/estatisticas-modalidades', methods=['GET'])
def estatisticas_modalidades():
    """Estatísticas detalhadas por modalidade"""
    try:
        # Total de avaliações por modalidade
        total_avaliacoes_modalidade = db.session.query(
            Avaliacao.modalidade,
            func.count(Avaliacao.id).label('total')
        ).group_by(Avaliacao.modalidade).all()
        
        # Média geral por modalidade
        media_geral_modalidade = db.session.query(
            Avaliacao.modalidade,
            func.avg(Avaliacao.pontuacao_geral).label('media')
        ).group_by(Avaliacao.modalidade).all()
        
        # Funcionários melhor avaliados por modalidade
        top_modalidade_futebol = db.session.query(
            Funcionario.nome,
            func.avg(Avaliacao.pontuacao_geral).label('media')
        ).join(Avaliacao, Funcionario.id == Avaliacao.id_avaliado)\
         .filter(Avaliacao.modalidade == 'Futebol')\
         .group_by(Funcionario.id, Funcionario.nome)\
         .order_by(desc('media'))\
         .limit(5).all()
        
        top_modalidade_multimodal = db.session.query(
            Funcionario.nome,
            func.avg(Avaliacao.pontuacao_geral).label('media')
        ).join(Avaliacao, Funcionario.id == Avaliacao.id_avaliado)\
         .filter(Avaliacao.modalidade == 'Multimodalidades')\
         .group_by(Funcionario.id, Funcionario.nome)\
         .order_by(desc('media'))\
         .limit(5).all()
        
        return jsonify({
            'total_avaliacoes_por_modalidade': [
                {'modalidade': modalidade, 'total': total}
                for modalidade, total in total_avaliacoes_modalidade
            ],
            'media_geral_por_modalidade': [
                {'modalidade': modalidade, 'media': round(media, 2)}
                for modalidade, media in media_geral_modalidade
            ],
            'top_futebol': [
                {'nome': nome, 'media': round(media, 2)}
                for nome, media in top_modalidade_futebol
            ],
            'top_multimodalidades': [
                {'nome': nome, 'media': round(media, 2)}
                for nome, media in top_modalidade_multimodal
            ]
        }), 200
        
    except Exception as e:
        return jsonify({'erro': str(e)}), 500

@relatorios_bp.route('/relatorios/exportar-ranking', methods=['GET'])
def exportar_ranking():
    """Exporta ranking em formato CSV"""
    try:
        import csv
        from io import StringIO
        
        # Buscar dados do ranking
        ranking_data = ranking_geral()
        if ranking_data[1] != 200:
            return ranking_data
            
        ranking_json = ranking_data[0].get_json()
        ranking = ranking_json['ranking']
        
        # Criar CSV em memória
        output = StringIO()
        writer = csv.writer(output)
        
        # Escrever cabeçalho
        writer.writerow([
            'Posição', 'Nome', 'Departamento', 'Média Geral', 
            'Média Futebol', 'Média Multimodalidades', 'Total Avaliações'
        ])
        
        # Escrever dados
        for func in ranking:
            writer.writerow([
                func['posicao'],
                func['nome'],
                func['departamento'],
                func['media_geral'],
                func['media_futebol'] or '',
                func['media_multimodalidades'] or '',
                func['total_avaliacoes']
            ])
        
        # Preparar resposta
        output.seek(0)
        return jsonify({
            'csv_data': output.getvalue(),
            'filename': f'ranking_{datetime.now().strftime("%Y%m%d_%H%M%S")}.csv'
        }), 200
        
    except Exception as e:
        return jsonify({'erro': str(e)}), 500