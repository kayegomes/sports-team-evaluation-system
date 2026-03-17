if (typeof window.APP_INITIALIZED !== 'undefined') {
    console.warn('⚠️ Script já foi carregado. Ignorando recarregamento.');
    // Não executar nada se já foi inicializado
} else {
    window.APP_INITIALIZED = true;

    // Configuração da API
    const API_BASE = '/api';

    // Estado da aplicação
    let currentUser = null;
    let funcionarios = [];
    let criterios = [];
    let textosCriterios = [];
    let avaliacoes = [];
    let dossies = [];
    let funcionarioSelecionado = null;
    let historicos = [];
    let avaliacoesVisualizacao = [];
    let rankingData = null;
    let chartInstance = null;

    // ============ FUNÇÕES GLOBAIS ============

    // Carregar dados do funcionário selecionado
    // Substitua a função carregarDadosFuncionario por esta versão melhorada
    window.carregarDadosFuncionario = async function () {
        const filtroFuncionarioVis = document.getElementById('filtroFuncionarioVis');
        if (!filtroFuncionarioVis) return;

        const funcionarioId = filtroFuncionarioVis.value;

        if (!funcionarioId) {
            const conteudoVisualizacao = document.getElementById('conteudoVisualizacao');
            if (conteudoVisualizacao) {
                conteudoVisualizacao.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">👤</div>
                    <p>Selecione um funcionário para visualizar seus históricos e avaliações</p>
                </div>
            `;
            }
            return;
        }

        funcionarioSelecionado = funcionarios.find(f => f.id == funcionarioId);

        try {
            console.log(`🔍 Buscando dados para funcionário ID: ${funcionarioId}`);

            // ABORDAGEM ALTERNATIVA: Carregar todos os dossiês e filtrar no frontend
            console.log('🔄 Usando abordagem alternativa para carregar históricos...');

            // Tentar carregar dossiês de duas formas diferentes
            let historicosCarregados = [];

            // Método 1: Tentar rota específica (pode falhar com 403)
            try {
                const historicoResponse = await fetch(`${API_BASE}/dossies/funcionario/${funcionarioId}`, {
                    credentials: 'include',
                    headers: {
                        'Content-Type': 'application/json'
                    }
                });

                if (historicoResponse.ok) {
                    const historicoData = await historicoResponse.json();
                    historicosCarregados = historicoData.success ? historicoData.dossies : [];
                    console.log(`✅ Históricos carregados via rota específica: ${historicosCarregados.length}`);
                } else if (historicoResponse.status === 403) {
                    console.log('⚠️ Acesso negado na rota específica, tentando método alternativo...');
                    // Vamos para o método 2
                    throw new Error('Acesso negado');
                } else {
                    console.log(`⚠️ Outro erro na rota específica: ${historicoResponse.status}`);
                    // Vamos para o método 2
                    throw new Error(`Erro HTTP: ${historicoResponse.status}`);
                }
            } catch (error) {
                // Método 2: Carregar todos os dossiês e filtrar no frontend
                console.log('🔄 Tentando método alternativo: carregar todos os dossiês...');

                const todosDossiesResponse = await fetch(`${API_BASE}/dossies`, {
                    credentials: 'include'
                });

                if (todosDossiesResponse.ok) {
                    const todosDossiesData = await todosDossiesResponse.json();
                    if (todosDossiesData.success) {
                        // Filtrar dossiês pelo funcionário selecionado
                        historicosCarregados = todosDossiesData.dossies.filter(
                            d => d.id_funcionario == funcionarioId
                        );
                        console.log(`✅ Históricos carregados via filtro: ${historicosCarregados.length} de ${todosDossiesData.dossies.length} totais`);
                    }
                } else {
                    console.log(`❌ Erro ao carregar todos os dossiês: ${todosDossiesResponse.status}`);
                    historicosCarregados = [];
                }
            }

            historicos = historicosCarregados;

            // Carregar avaliações (esta parte está funcionando)
            const avaliacaoResponse = await fetch(`${API_BASE}/avaliacoes?avaliado_id=${funcionarioId}`, {
                credentials: 'include'
            });

            console.log(`📊 Status da resposta de avaliações: ${avaliacaoResponse.status}`);

            const avaliacaoData = await avaliacaoResponse.json();
            avaliacoesVisualizacao = avaliacaoData.success ? avaliacaoData.avaliacoes : [];
            console.log(`📝 Avaliações carregadas: ${avaliacoesVisualizacao.length}`);

            // Renderizar conteúdo
            renderizarConteudo();

            // Mostrar resumo
            showNotification(
                `Carregado: ${avaliacoesVisualizacao.length} avaliações e ${historicos.length} históricos`,
                'success'
            );

        } catch (error) {
            console.error('❌ Erro ao carregar dados:', error);

            const conteudoVisualizacao = document.getElementById('conteudoVisualizacao');
            if (conteudoVisualizacao) {
                conteudoVisualizacao.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">🚫</div>
                    <h3>Erro ao carregar dados</h3>
                    <p>${error.message}</p>
                    <div style="margin-top: 1rem;">
                        <button class="btn btn-primary" onclick="carregarDadosFuncionario()">
                            Tentar Novamente
                        </button>
                        <button class="btn btn-secondary" onclick="debugRotasDossies()" style="margin-left: 0.5rem;">
                            Debug
                        </button>
                    </div>
                </div>
            `;
            }

            showNotification('Erro ao carregar dados do funcionário', 'error');
        }
    }
    // DEBUG: Ver todos os funcionários e seus dados
    window.verTodosFuncionariosComDados = async function () {
        console.log('=== 👥 DIAGNÓSTICO COMPLETO DOS FUNCIONÁRIOS ===');

        if (!funcionarios || funcionarios.length === 0) {
            console.log('❌ Nenhum funcionário carregado no frontend');
            return;
        }

        console.log(`📊 Total de funcionários: ${funcionarios.length}`);

        for (const func of funcionarios) {
            console.log(`\n🔍 Verificando funcionário: ${func.nome} (ID: ${func.id})`);

            // Verificar dossiês
            try {
                const dossiesResponse = await fetch(`${API_BASE}/dossies/funcionario/${func.id}`, {
                    credentials: 'include'
                });

                if (dossiesResponse.ok) {
                    const dossiesData = await dossiesResponse.json();
                    const totalDossies = dossiesData.success ? dossiesData.dossies.length : 0;
                    console.log(`   📁 Dossiês: ${totalDossies}`);
                } else {
                    console.log(`   📁 Dossiês: Erro ${dossiesResponse.status}`);
                }
            } catch (error) {
                console.log(`   📁 Dossiês: ${error.message}`);
            }

            // Verificar avaliações
            try {
                const avaliacoesResponse = await fetch(`${API_BASE}/avaliacoes?avaliado_id=${func.id}`, {
                    credentials: 'include'
                });

                if (avaliacoesResponse.ok) {
                    const avaliacoesData = await avaliacoesResponse.json();
                    const totalAvaliacoes = avaliacoesData.success ? avaliacoesData.avaliacoes.length : 0;
                    console.log(`   📝 Avaliações: ${totalAvaliacoes}`);
                } else {
                    console.log(`   📝 Avaliações: Erro ${avaliacoesResponse.status}`);
                }
            } catch (error) {
                console.log(`   📝 Avaliações: ${error.message}`);
            }
        }

        console.log('\n💡 FUNCIONÁRIOS COM DADOS DISPONÍVEIS:');
        console.log('   Execute no console: verFuncionarioComDados(ID) para ver detalhes');
    };

    // DEBUG: Ver dados de um funcionário específico
    window.verFuncionarioComDados = async function (funcionarioId) {
        console.log(`=== 🔍 DETALHES DO FUNCIONÁRIO ID: ${funcionarioId} ===`);

        const funcionario = funcionarios.find(f => f.id == funcionarioId);
        if (!funcionario) {
            console.log('❌ Funcionário não encontrado');
            return;
        }

        console.log(`Nome: ${funcionario.nome}`);
        console.log(`Cargo: ${funcionario.cargo}`);
        console.log(`Departamento: ${funcionario.departamento}`);

        // Carregar todos os dossiês
        try {
            const todosDossiesResponse = await fetch(`${API_BASE}/dossies`, {
                credentials: 'include'
            });

            if (todosDossiesResponse.ok) {
                const todosDossiesData = await todosDossiesResponse.json();
                if (todosDossiesData.success) {
                    const dossiesDoFuncionario = todosDossiesData.dossies.filter(
                        d => d.id_funcionario == funcionarioId
                    );

                    console.log(`\n📁 DOSSIÊS (${dossiesDoFuncionario.length}):`);
                    dossiesDoFuncionario.forEach(d => {
                        console.log(`   - ${d.titulo} (${new Date(d.data_evento).toLocaleDateString('pt-BR')})`);
                        console.log(`     Evento: ${d.evento} - ${d.tipo_evento}`);
                        console.log(`     Tópico: ${d.topico}`);
                    });
                }
            }
        } catch (error) {
            console.log('❌ Erro ao carregar dossiês:', error);
        }

        // Carregar avaliações
        try {
            const avaliacoesResponse = await fetch(`${API_BASE}/avaliacoes?avaliado_id=${funcionarioId}`, {
                credentials: 'include'
            });

            if (avaliacoesResponse.ok) {
                const avaliacoesData = await avaliacoesResponse.json();
                if (avaliacoesData.success) {
                    console.log(`\n📝 AVALIAÇÕES (${avaliacoesData.avaliacoes.length}):`);
                    avaliacoesData.avaliacoes.forEach(av => {
                        console.log(`   - ${av.modalidade} (${new Date(av.data_avaliacao).toLocaleDateString('pt-BR')})`);
                        console.log(`     Nota: ${av.pontuacao_geral}`);
                        console.log(`     Critérios: ${av.detalhes.length}`);
                    });
                }
            }
        } catch (error) {
            console.log('❌ Erro ao carregar avaliações:', error);
        }
    };
    // Filtrar históricos por critério
    window.filtrarHistoricos = function () {
        renderizarConteudo();
    }

    // Mostrar detalhes do histórico em modal
    window.mostrarDetalhesHistorico = function (historicoId) {
        const historico = historicos.find(h => h.id === historicoId);
        if (!historico) return;

        const modal = document.getElementById('historicoDetalhesModal');
        const content = document.getElementById('historicoDetalhesContent');

        if (!modal || !content) return;

        content.innerHTML = `
        <div style="line-height: 1.8;">
            <h4 style="margin-bottom: 1rem; color: #667eea;">${historico.titulo}</h4>
            <p><strong>Data:</strong> ${new Date(historico.data_evento).toLocaleDateString('pt-BR')}</p>
            <p><strong>Evento:</strong> ${historico.evento}</p>
            <p><strong>Tipo:</strong> ${historico.tipo_evento}</p>
            <p style="text-transform: capitalize;"><strong>Por:</strong> ${historico.email_mentor ? historico.email_mentor.split('@')[0].replace('.', ' ') : '—'}</p>
            <hr style="margin: 1.5rem 0; border: none; border-top: 1px solid #ddd;">
            <div style="margin-bottom: 1.5rem;">
                <h5 style="color: #28a745; margin-bottom: 0.5rem;">PONTOS FORTES:</h5>
                <p style="white-space: pre-wrap;">${historico.pontos_fortes || 'Não informado'}</p>
            </div>
            <div>
                <h5 style="color: #dc3545; margin-bottom: 0.5rem;">PONTOS A DESENVOLVER:</h5>
                <p style="white-space: pre-wrap;">${historico.pontos_desenvolver || 'Não informado'}</p>
            </div>
        </div>
    `;

        modal.classList.add('show');
    }

    // Fechar modal de detalhes do histórico
    window.fecharModalHistoricoDetalhes = function () {
        const modal = document.getElementById('historicoDetalhesModal');
        if (modal) {
            modal.classList.remove('show');
        }
    }

    // Atualizar nota final da avaliação
    window.atualizarNotaFinal = async function (avaliacaoId, novaNota) {
        const notaFloat = parseFloat(novaNota);

        if (isNaN(notaFloat) || notaFloat < 0 || notaFloat > 4) {
            showNotification('Nota deve estar entre 0 e 4', 'error');
            return;
        }

        try {
            const response = await fetch(`${API_BASE}/avaliacoes/${avaliacaoId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                credentials: 'include',
                body: JSON.stringify({
                    pontuacao_geral: notaFloat
                })
            });

            const data = await response.json();

            if (response.ok) {
                showNotification('Nota final atualizada com sucesso!', 'success');

                const avaliacaoIndex = avaliacoesVisualizacao.findIndex(a => a.id === avaliacaoId);
                if (avaliacaoIndex !== -1) {
                    avaliacoesVisualizacao[avaliacaoIndex].pontuacao_geral = notaFloat;
                }

                await carregarDadosFuncionario();
            } else {
                showNotification(data.erro || 'Erro ao atualizar nota', 'error');
                carregarDadosFuncionario();
            }
        } catch (error) {
            console.error('Erro ao atualizar nota:', error);
            showNotification('Erro de conexão', 'error');
            carregarDadosFuncionario();
        }
    }

    // Atualizar nota de critério específico
    window.atualizarNotaCriterio = async function (avaliacaoId, detalheId, novaNota) {
        const notaFloat = parseFloat(novaNota);

        if (isNaN(notaFloat) || notaFloat < 0 || notaFloat > 4) {
            showNotification('Nota deve estar entre 0 e 4', 'error');
            return;
        }

        try {
            // Buscar a avaliação completa
            const avaliacaoAtual = avaliacoesVisualizacao.find(a => a.id === avaliacaoId);
            if (!avaliacaoAtual) {
                showNotification('Avaliação não encontrada', 'error');
                return;
            }

            // Atualizar o detalhe localmente
            const detalheIndex = avaliacaoAtual.detalhes.findIndex(d => d.id === detalheId);
            if (detalheIndex === -1) {
                showNotification('Critério não encontrado', 'error');
                return;
            }

            // Criar cópia dos detalhes com a nota atualizada
            const detalhesAtualizados = avaliacaoAtual.detalhes.map(d => {
                if (d.id === detalheId) {
                    return { ...d, pontuacao: notaFloat };
                }
                return d;
            });

            // Calcular nova média
            const novaMedia = detalhesAtualizados.reduce((sum, d) => sum + d.pontuacao, 0) / detalhesAtualizados.length;

            // Enviar atualização completa para o backend
            const response = await fetch(`${API_BASE}/avaliacoes/${avaliacaoId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                credentials: 'include',
                body: JSON.stringify({
                    pontuacao_geral: parseFloat(novaMedia.toFixed(2)),
                    detalhes: detalhesAtualizados.map(d => ({
                        id: d.id,
                        pontuacao: d.pontuacao
                    }))
                })
            });

            const data = await response.json();

            if (response.ok) {
                showNotification('Nota do critério atualizada com sucesso!', 'success');
                await carregarDadosFuncionario();
            } else {
                showNotification(data.erro || 'Erro ao atualizar nota do critério', 'error');
                carregarDadosFuncionario();
            }
        } catch (error) {
            console.error('Erro ao atualizar nota do critério:', error);
            showNotification('Erro de conexão', 'error');
            carregarDadosFuncionario();
        }
    }

    // Ver detalhes do funcionário
    window.verDetalhesFuncionario = function (funcionarioId) {
        showSection('dashboard');
        const filtroFuncionarioVis = document.getElementById('filtroFuncionarioVis');
        if (filtroFuncionarioVis) {
            filtroFuncionarioVis.value = funcionarioId;
        }
        carregarDadosFuncionario();
    }

    // Exportar ranking para CSV
    // Exportar ranking para CSV (Gera a partir dos dados filtrados no frontend)
    window.exportarRanking = function () {
        try {
            if (!rankingData || !rankingData.ranking || rankingData.ranking.length === 0) {
                showNotification('Nenhum dado para exportar', 'warning');
                return;
            }

            const ranking = rankingData.ranking;
            
            // Criar CSV
            let csvContent = "Posicao;Nome;Cargo;Departamento/Modalidade;Media Geral;Media Futebol;Media Multimodalidades;Total Avaliacoes\n";
            
            ranking.forEach(func => {
                const linha = [
                    func.posicao,
                    func.nome,
                    func.cargo || '-',
                    func.departamento || '-',
                    func.media_geral,
                    func.media_futebol || '-',
                    func.media_multimodalidades || '-',
                    func.total_avaliacoes
                ].join(";");
                csvContent += linha + "\n";
            });

            // Download (usando BOM para Excel identificar UTF-8)
            const blob = new Blob(["\ufeff" + csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            const p = document.getElementById('filtroPeriodoRanking')?.value || 'geral';
            const filename = `ranking_${p}_${new Date().toISOString().slice(0,10)}.csv`;
            
            link.setAttribute('href', url);
            link.setAttribute('download', filename);
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            showNotification('Ranking exportado com sucesso!', 'success');
        } catch (error) {
            console.error('Erro ao exportar ranking:', error);
            showNotification('Erro ao exportar: ' + error.message, 'error');
        }
    }



    // CORREÇÃO: Substituir completamente a função original
    // CORREÇÃO DEFINITIVA: Substituir completamente a função carregarRanking pela versão que funciona no frontend
    // SOLUÇÃO CORRIGIDA: Usar modalidade das avaliações em vez de departamento do funcionário
    window.carregarRanking = async function () {
        try {
            showLoadingRanking();

            console.log('🔄 Carregando TODOS os dados SEM filtros para processamento no frontend...');

            // Carregar dados considerando o filtro de período no backend
            const periodoFiltro = document.getElementById('filtroPeriodoRanking')?.value || 'todos';
            const response = await fetch(`${API_BASE}/relatorios/ranking?periodo=${periodoFiltro}`, {
                credentials: 'include'
            });

            if (!response.ok) {
                throw new Error(`Erro HTTP: ${response.status}`);
            }

            const data = await response.json();
            console.log('📊 Dados completos recebidos:', data.ranking?.length, 'funcionários');

            if (!data.ranking || data.ranking.length === 0) {
                console.log('❌ Nenhum dado recebido do backend');
                rankingData = data;
                renderizarRanking();
                renderizarGraficoComparativo();
                renderizarEstatisticas();
                return;
            }

            // CORREÇÃO: Enriquecer os dados do ranking com informações das avaliações
            const rankingEnriquecido = data.ranking.map(funcRanking => {
                const funcionarioCompleto = funcionarios.find(f => f.id === funcRanking.id);

                // Buscar a modalidade real das avaliações (excluindo CALIBRADA que é uso interno)
                let modalidadeFuncionario = null;
                const avaliacoesFuncionario = avaliacoes.filter(av =>
                    av.id_avaliado === funcRanking.id &&
                    av.modalidade &&
                    av.modalidade.toUpperCase() !== 'CALIBRADA'
                );

                if (avaliacoesFuncionario.length > 0) {
                    modalidadeFuncionario = avaliacoesFuncionario[0].modalidade;
                    console.log(`🔍 Funcionário ${funcRanking.nome}: modalidade = "${modalidadeFuncionario}"`);
                }

                return {
                    ...funcRanking,
                    cargo: funcRanking.cargo && funcRanking.cargo !== 'undefined' ? funcRanking.cargo : funcionarioCompleto?.cargo,
                    // CORREÇÃO: Usar modalidade das avaliações em vez de departamento do funcionário
                    departamento: modalidadeFuncionario || funcionarioCompleto?.departamento,
                    nome: funcRanking.nome || funcionarioCompleto?.nome,
                    // Guardar a modalidade real para debug
                    modalidade_real: modalidadeFuncionario
                };
            });

            console.log('🎯 Aplicando TODOS os filtros no frontend...');

            let rankingFiltrado = rankingEnriquecido;
            const departamentoFiltro = document.getElementById('filtroDepartamentoRanking')?.value;
            const cargoFiltro = document.getElementById('filtroCargoRanking')?.value;
            const criterioFiltro = document.getElementById('filtroCriterioRanking')?.value;

            // Filtro de modalidade: usa includes() para cobrir tanto "FUTEBOL" quanto "Esportes - Futebol"
            if (departamentoFiltro && departamentoFiltro !== '') {
                console.log('🎯 Aplicando filtro de MODALIDADE:', departamentoFiltro);
                const antes = rankingFiltrado.length;
                const filtroLower = departamentoFiltro.toLowerCase().trim();

                rankingFiltrado = rankingFiltrado.filter(func => {
                    // Obter modalidade: primeiro do campo departamento, senão das avaliações
                    let modalidade = func.departamento;

                    if (!modalidade || modalidade === 'undefined' || modalidade === 'null') {
                        const avaliacoesFunc = avaliacoes.filter(av => av.id_avaliado === func.id);
                        if (avaliacoesFunc.length > 0) {
                            modalidade = avaliacoesFunc[0].modalidade;
                        }
                    }

                    if (!modalidade) return false;

                    const modalidadeLower = modalidade.toLowerCase().trim();

                    // Funciona com ambos os formatos:
                    // "futebol" === filtro "futebol" → true
                    // "esportes - futebol".includes("futebol") → true
                    // "futebol".includes("futebol") → true
                    const match = modalidadeLower.includes(filtroLower) || filtroLower.includes(modalidadeLower);

                    if (match) {
                        console.log(`   ✅ ${func.nome} - "${modalidade}" bate com filtro "${departamentoFiltro}"`);
                    }

                    return match;
                });

                console.log(`   Resultado modalidade: ${antes} → ${rankingFiltrado.length} funcionários`);
            }

            // Filtro de cargo (mantido igual)
            if (cargoFiltro && cargoFiltro !== '' && cargoFiltro !== 'geral') {
                console.log('👔 Aplicando filtro de cargo:', cargoFiltro);
                const antes = rankingFiltrado.length;

                rankingFiltrado = rankingFiltrado.filter(func => {
                    if (!func.cargo) {
                        console.log(`   ⚠️ Cargo não definido para: ${func.nome}`);
                        return false;
                    }

                    const cargoLower = func.cargo.toLowerCase();
                    let match = false;

                    if (cargoFiltro === 'narrador') {
                        match = cargoLower.includes('narrador');
                    } else if (cargoFiltro === 'comentarista') {
                        match = cargoLower.includes('comentarista');
                    }

                    if (match) {
                        console.log(`   ✅ ${func.nome} - Cargo: "${func.cargo}" → "${cargoFiltro}"`);
                    } else {
                        console.log(`   ❌ ${func.nome} - Cargo: "${func.cargo}" ≠ "${cargoFiltro}"`);
                    }

                    return match;
                });

                console.log(`   Resultado cargo: ${antes} → ${rankingFiltrado.length} funcionários`);
            }

            // Filtro de critério
            if (criterioFiltro && criterioFiltro !== '') {
                console.log('🎯 Aplicando filtro de critério:', criterioFiltro);
                const antes = rankingFiltrado.length;

                // Buscar o ID do critério pelo nome
                const criterio = criterios.find(c => c.nome === criterioFiltro);
                if (!criterio) {
                    console.log('⚠️ Critério não encontrado:', criterioFiltro);
                } else {
                    console.log('🔍 Critério encontrado - ID:', criterio.id, 'Nome:', criterio.nome);

                    // Recalcular médias baseado no critério específico
                    rankingFiltrado = rankingFiltrado.map(func => {
                        // Buscar avaliações do funcionário
                        const avaliacoesFunc = avaliacoes.filter(av => av.id_avaliado === func.id);

                        if (avaliacoesFunc.length === 0) {
                            return { ...func, media_geral: 0, total_avaliacoes: 0 };
                        }

                        // Calcular média do critério específico
                        let somaNotas = 0;
                        let totalNotas = 0;

                        avaliacoesFunc.forEach(av => {
                            if (av.detalhes && Array.isArray(av.detalhes)) {
                                const detalhe = av.detalhes.find(d => d.id_criterio === criterio.id || d.criterio_nome === criterioFiltro);
                                if (detalhe && detalhe.pontuacao !== null && detalhe.pontuacao !== undefined) {
                                    somaNotas += parseFloat(detalhe.pontuacao);
                                    totalNotas++;
                                }
                            }
                        });

                        const mediaCriterio = totalNotas > 0 ? somaNotas / totalNotas : 0;

                        console.log(`   📊 ${func.nome}: ${totalNotas} avaliações, média ${criterioFiltro} = ${mediaCriterio.toFixed(2)}`);

                        return {
                            ...func,
                            media_geral: mediaCriterio,
                            total_avaliacoes: totalNotas
                        };
                    });

                    // Filtrar funcionários que têm avaliações para este critério
                    rankingFiltrado = rankingFiltrado.filter(func => func.total_avaliacoes > 0);

                    // Reordenar por média do critério
                    rankingFiltrado.sort((a, b) => (b.media_geral || 0) - (a.media_geral || 0));

                    // Atualizar posições
                    rankingFiltrado.forEach((func, index) => {
                        func.posicao = index + 1;
                    });

                    console.log(`   Resultado critério: ${antes} → ${rankingFiltrado.length} funcionários`);
                }
            }

            // DEBUG: Mostrar resultado final
            console.log('📋 RESULTADO FINAL DOS FILTROS:');
            if (rankingFiltrado.length > 0) {
                console.log(`✅ ${rankingFiltrado.length} funcionários encontrados:`);
                rankingFiltrado.forEach((func, index) => {
                    console.log(`   ${index + 1}. ${func.nome} | ${func.cargo} | Modalidade: "${func.departamento}"`);
                });
            } else {
                console.log('❌ Nenhum funcionário corresponde aos filtros');
                console.log('🔍 Dados disponíveis para debug:');
                rankingEnriquecido.forEach((func, index) => {
                    console.log(`   ${index + 1}. ${func.nome} | ${func.cargo} | Modalidade: "${func.departamento}" | Depto Real: "${funcionarios.find(f => f.id === func.id)?.departamento}"`);
                });
            }

            // Atualizar os dados para as funções de renderização
            rankingData = {
                ...data,
                ranking: rankingFiltrado,
                estatisticas: {
                    ...data.estatisticas,
                    total_funcionarios: rankingFiltrado.length,
                    media_geral_ranking: rankingFiltrado.length > 0 ?
                        rankingFiltrado.reduce((sum, f) => sum + (parseFloat(f.media_geral) || 0), 0) / rankingFiltrado.length : 0
                },
                filtros: {
                    departamento: departamentoFiltro || null,
                    cargo: cargoFiltro || null,
                    periodo: document.getElementById('filtroPeriodoRanking')?.value || 'todos'
                }
            };

            console.log('🎉 Filtros aplicados com sucesso!');
            console.log('📈 Renderizando ranking com', rankingFiltrado.length, 'funcionários...');
            renderizarRanking();

            console.log('📊 Renderizando gráfico...');
            renderizarGraficoComparativo();

            console.log('🔢 Renderizando estatísticas...');
            renderizarEstatisticas();

            console.log('✅ Ranking carregado com sucesso!');

        } catch (error) {
            console.error('❌ Erro ao carregar ranking:', error);
            showNotification('Erro ao carregar ranking: ' + error.message, 'error');

            const container = document.getElementById('ranking-container');
            if (container) {
                container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">❌</div>
                    <p>Erro ao carregar dados: ${error.message}</p>
                    <button class="btn btn-primary" onclick="carregarRanking()">Tentar Novamente</button>
                </div>
            `;
            }
        } finally {
            esconderLoadingRanking();
        }
    };

    // ============ FIM DAS FUNÇÕES GLOBAIS ============

    // Inicialização
    document.addEventListener('DOMContentLoaded', function () {
        checkAuthentication();
        setupEventListeners();
    });

    // Verificar autenticação
    async function checkAuthentication() {
        try {
            const response = await fetch(`${API_BASE}/auth/check`, {
                credentials: 'include'
            });
            const data = await response.json();

            if (data.authenticated) {
                currentUser = data.user;
                showMainApp();
                loadInitialData();
            } else {
                showLoginModal();
            }
        } catch (error) {
            console.error('Erro ao verificar autenticação:', error);
            showLoginModal();
        }
    }

    // Mostrar modal de login
    function showLoginModal() {
        const loginModal = document.getElementById('loginModal');
        if (loginModal) {
            loginModal.classList.add('show');
        }
    }

    // Esconder modal de login
    function hideLoginModal() {
        const loginModal = document.getElementById('loginModal');
        if (loginModal) {
            loginModal.classList.remove('show');
        }
    }

    // Mostrar aplicação principal
    function showMainApp() {
        hideLoginModal();

        const header = document.querySelector('.header');
        const nav = document.querySelector('.nav');
        const main = document.querySelector('.main');

        if (header) header.style.display = 'block';
        if (nav) nav.style.display = 'flex';
        if (main) main.style.display = 'block';

        if (currentUser) {
            const userEmail = document.getElementById('userEmail');
            if (userEmail) {
                userEmail.textContent = currentUser.email;
            }
        }
    }

    // Setup de event listeners

    function setupEventListeners() {
        console.log('🔧 Configurando event listeners...');

        // Login form
        const loginForm = document.getElementById('loginForm');
        if (loginForm) {
            loginForm.addEventListener('submit', handleLogin);
        }

        // Logout button
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', handleLogout);
        }

        // Navigation
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const section = e.target.closest('.nav-btn').dataset.section;
                showSection(section);
            });
        });

        // Forms
        const funcionarioForm = document.getElementById('funcionarioForm');
        if (funcionarioForm) {
            funcionarioForm.addEventListener('submit', handleFuncionarioSubmit);
        }

        const avaliacaoForm = document.getElementById('avaliacaoForm');
        if (avaliacaoForm) {
            avaliacaoForm.addEventListener('submit', handleAvaliacaoSubmit);
        }

        const dossieForm = document.getElementById('dossieForm');
        if (dossieForm) {
            dossieForm.addEventListener('submit', handleDossieSubmit);
        }

        // Funcionário select change
        const funcionarioAvaliado = document.getElementById('funcionarioAvaliado');
        if (funcionarioAvaliado) {
            funcionarioAvaliado.addEventListener('change', handleFuncionarioChange);
        }

        // CORREÇÃO: Os event listeners dos filtros serão adicionados na populateSelects
        // para garantir que os elementos existam quando os listeners forem adicionados

        // Botão exportar ranking
        const btnExportarRanking = document.getElementById('btnExportarRanking');
        if (btnExportarRanking) {
            btnExportarRanking.addEventListener('click', exportarRanking);
        }

        console.log('✅ Event listeners configurados');
    }

    // Handle login
    async function handleLogin(e) {
        e.preventDefault();

        const emailInput = document.getElementById('loginEmail');
        if (!emailInput) return;

        const email = emailInput.value.trim();

        if (!email) {
            showNotification('Email é obrigatório', 'error');
            return;
        }

        try {
            const response = await fetch(`${API_BASE}/auth/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                credentials: 'include',
                body: JSON.stringify({ email })
            });

            const data = await response.json();

            if (data.success) {
                currentUser = data.user;
                showMainApp();
                loadInitialData();
                showNotification('Login realizado com sucesso!', 'success');
            } else {
                showNotification(data.message || 'Erro no login', 'error');
            }
        } catch (error) {
            console.error('Erro no login:', error);
            showNotification('Erro de conexão', 'error');
        }
    }

    // Handle logout
    async function handleLogout() {
        try {
            await fetch(`${API_BASE}/auth/logout`, {
                method: 'POST',
                credentials: 'include'
            });

            currentUser = null;
            const header = document.querySelector('.header');
            const nav = document.querySelector('.nav');
            const main = document.querySelector('.main');

            if (header) header.style.display = 'none';
            if (nav) nav.style.display = 'none';
            if (main) main.style.display = 'none';

            showLoginModal();
            showNotification('Logout realizado com sucesso!', 'success');
        } catch (error) {
            console.error('Erro no logout:', error);
        }
    }

    // Carregar dados iniciais

    async function loadInitialData() {
        try {
            await Promise.all([
                loadFuncionarios(),
                loadCriterios(),
                loadTextosCriterios(),
                loadAvaliacoes(),
                loadDossies()
            ]);
            updateDashboard();
            populateSelects(); // Esta função agora existe
            popularSelectVisualizacao();
        } catch (error) {
            console.error('Erro ao carregar dados iniciais:', error);
        }
    }

    // Carregar funcionários
    async function loadFuncionarios() {
        try {
            console.log('Carregando funcionários...');
            const response = await fetch(`${API_BASE}/funcionarios`, {
                credentials: 'include'
            });
            console.log('Response status:', response.status);
            const data = await response.json();
            console.log('Data received:', data);

            if (response.ok) {
                funcionarios = data;
                console.log('Funcionários carregados:', funcionarios.length);
                renderFuncionarios();
            } else {
                console.error('Erro na resposta:', data);
            }
        } catch (error) {
            console.error('Erro ao carregar funcionários:', error);
        }
    }

    // Carregar critérios
    async function loadCriterios() {
        try {
            const response = await fetch(`${API_BASE}/criterios`, {
                credentials: 'include'
            });
            const data = await response.json();

            if (response.ok) {
                criterios = data;
            }
        } catch (error) {
            console.error('Erro ao carregar critérios:', error);
        }
    }

    // Carregar textos dos critérios
    async function loadTextosCriterios() {
        try {
            const response = await fetch(`${API_BASE}/criterios/textos`, {
                credentials: 'include'
            });
            const data = await response.json();

            if (response.ok) {
                textosCriterios = data;
            }
        } catch (error) {
            console.error('Erro ao carregar textos dos critérios:', error);
        }
    }

    // Carregar avaliações
    async function loadAvaliacoes() {
        try {
            console.log('Carregando avaliações...');
            const response = await fetch(`${API_BASE}/avaliacoes`, {
                credentials: 'include'
            });
            console.log('Avaliações response status:', response.status);
            const data = await response.json();
            console.log('Avaliações data received:', data);

            if (data.success) {
                avaliacoes = data.avaliacoes;
                console.log('Avaliações carregadas:', avaliacoes.length);

                // DEBUG: Mostrar modalidades registradas
                console.log('🔍 DEBUG - Modalidades nas avaliações:');
                avaliacoes.forEach((av, index) => {
                    console.log(`  Avaliação ${index + 1}: modalidade="${av.modalidade}"`);
                });
            } else {
                console.error('Erro na resposta de avaliações:', data);
            }
        } catch (error) {
            console.error('Erro ao carregar avaliações:', error);
        }
    }

    // Carregar dossiês
    async function loadDossies() {
        try {
            const response = await fetch(`${API_BASE}/dossies`, {
                credentials: 'include'
            });
            const data = await response.json();

            if (data.success) {
                dossies = data.dossies;
                renderDossies();
            }
        } catch (error) {
            console.error('Erro ao carregar dossiês:', error);
        }
    }

    // Mostrar seção
    function showSection(sectionName) {
        // Atualizar navegação
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.classList.remove('active');
        });

        const activeNavBtn = document.querySelector(`[data-section="${sectionName}"]`);
        if (activeNavBtn) {
            activeNavBtn.classList.add('active');
        }

        // Mostrar seção
        document.querySelectorAll('.section').forEach(section => {
            section.classList.remove('active');
        });

        const activeSection = document.getElementById(sectionName);
        if (activeSection) {
            activeSection.classList.add('active');
        }

        // Carregar dados específicos da seção
        if (sectionName === 'nova-avaliacao') {
            loadCriteriosAvaliacao();
        } else if (sectionName === 'relatorios') {
            carregarRanking();
        }
    }

    function esconderLoadingRanking() {
        console.log('Loading do ranking finalizado');
    }

    // ============ FUNÇÕES DE RANKING ============

    // Mostrar loading no ranking
    function showLoadingRanking() {
        const container = document.getElementById('ranking-container');
        if (!container) return;

        container.innerHTML = `
        <div class="loading-state">
            <div class="spinner"></div>
            <p>Carregando ranking...</p>
        </div>
    `;
    }


    // Renderizar gráfico comparativo de rigor por modalidade
    function renderizarGraficoComparativo() {
        const container = document.getElementById('grafico-comparativo-container');
        if (!container) return;

        if (!rankingData || !rankingData.ranking) {
            container.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">📈</div>
                <p>Dados insuficientes para análise de rigor</p>
            </div>
        `;
            return;
        }

        // CORREÇÃO: Usar o ranking filtrado para calcular o comparativo de rigor
        let rankingFiltrado = rankingData.ranking;
        const cargoFiltro = document.getElementById('filtroCargoRanking')?.value;
        if (cargoFiltro && cargoFiltro !== '' && cargoFiltro !== 'geral') {
            rankingFiltrado = aplicarFiltroCargoFrontend(rankingFiltrado);
        }

        const funcionariosComFutebol = rankingFiltrado.filter(f => (parseFloat(f.media_futebol) || 0) > 0);
        const funcionariosComMultimodal = rankingFiltrado.filter(f => (parseFloat(f.media_multimodalidades) || 0) > 0);

        const mediaFutebol = funcionariosComFutebol.length > 0
            ? funcionariosComFutebol.reduce((sum, f) => sum + (parseFloat(f.media_futebol) || 0), 0) / funcionariosComFutebol.length
            : 0;

        const mediaMultimodal = funcionariosComMultimodal.length > 0
            ? funcionariosComMultimodal.reduce((sum, f) => sum + (parseFloat(f.media_multimodalidades) || 0), 0) / funcionariosComMultimodal.length
            : 0;

        const totalAvaliacoesFutebol = rankingFiltrado.reduce((sum, f) => sum + (f.modalidade_real === 'Futebol' ? (f.total_avaliacoes || 1) : 0), 0) || funcionariosComFutebol.length;
        const totalAvaliacoesMultimodal = rankingFiltrado.reduce((sum, f) => sum + (f.modalidade_real === 'Multimodalidades' ? (f.total_avaliacoes || 1) : 0), 0) || funcionariosComMultimodal.length;

        console.log('📈 Dados processados para gráfico:', {
            mediaFutebol,
            mediaMultimodal,
            totalAvaliacoesFutebol,
            totalAvaliacoesMultimodal
        });

        // CORREÇÃO: Verificar se temos dados válidos para exibir
        const temDadosFutebol = mediaFutebol > 0;
        const temDadosMultimodal = mediaMultimodal > 0;

        if (!temDadosFutebol && !temDadosMultimodal) {
            container.innerHTML = `
            <div class="comparativo-rigor">
                <div class="empty-state" style="grid-column: 1 / -1;">
                    <div class="empty-state-icon">📊</div>
                    <h4>Análise de Rigor por Modalidade</h4>
                    <p>Não há avaliações com modalidades específicas registradas para os filtros aplicados.</p>
                    
                    <div style="margin-top: 20px; text-align: left;">
                        <h5>Status das Avaliações:</h5>
                        <ul style="text-align: left; margin-left: 20px;">
                            <li>Média Geral: ${rankingData.estatisticas?.media_geral_ranking || 0}</li>
                            <li>Total de Funcionários: ${rankingData.estatisticas?.total_funcionarios || 0}</li>
                            <li>Média Futebol: ${rankingData.estatisticas?.media_futebol_geral || 'N/A'}</li>
                            <li>Média Multimodal: ${rankingData.estatisticas?.media_multimodal_geral || 'N/A'}</li>
                        </ul>
                    </div>
                    
                    <div style="margin-top: 15px; padding: 15px; background: #f8f9fa; border-radius: 8px;">
                        <strong>💡 Para habilitar a análise de rigor:</strong>
                        <p style="margin: 5px 0 0 0; font-size: 0.9em;">
                            Registre avaliações selecionando a modalidade "Futebol" ou "Multimodalidades" no formulário de avaliação.
                        </p>
                    </div>
                </div>
            </div>
        `;
            return;
        }

        // Se tem apenas uma modalidade, mostrar aviso
        if (temDadosFutebol && !temDadosMultimodal) {
            container.innerHTML = `
            <div class="comparativo-rigor">
                <div class="modalidade-stats futebol" style="grid-column: 1 / -1;">
                    <div class="modalidade-title">⚽ Futebol</div>
                    <div class="media-geral media-futebol">${mediaFutebol.toFixed(1)}</div>
                    <div class="stats-details">
                        <div class="stat-item">
                            <div class="stat-value">${totalAvaliacoesFutebol}</div>
                            <div class="stat-label">Avaliações</div>
                        </div>
                    </div>
                </div>
                
                <div class="empty-state" style="grid-column: 1 / -1; margin-top: 20px;">
                    <div class="empty-state-icon">🎯</div>
                    <h4>Análise de Rigor Multimodalidades</h4>
                    <p>Ainda não há avaliações de Multimodalidades para comparação.</p>
                    <p style="margin-top: 10px; font-size: 0.9em; color: #666;">
                        💡 Crie avaliações com modalidade "Multimodalidades" para habilitar a análise comparativa de rigor.
                    </p>
                </div>
            </div>
        `;
            return;
        }

        if (temDadosMultimodal && !temDadosFutebol) {
            container.innerHTML = `
            <div class="comparativo-rigor">
                <div class="modalidade-stats multimodal" style="grid-column: 1 / -1;">
                    <div class="modalidade-title">🎯 Multimodalidades</div>
                    <div class="media-geral media-multimodal">${mediaMultimodal.toFixed(1)}</div>
                    <div class="stats-details">
                        <div class="stat-item">
                            <div class="stat-value">${totalAvaliacoesMultimodal}</div>
                            <div class="stat-label">Avaliações</div>
                        </div>
                    </div>
                </div>
                
                <div class="empty-state" style="grid-column: 1 / -1; margin-top: 20px;">
                    <div class="empty-state-icon">⚽</div>
                    <h4>Análise de Rigor Futebol</h4>
                    <p>Ainda não há avaliações de Futebol para comparação.</p>
                    <p style="margin-top: 10px; font-size: 0.9em; color: #666;">
                        💡 Crie avaliações com modalidade "Futebol" para habilitar a análise comparativa de rigor.
                    </p>
                </div>
            </div>
        `;
            return;
        }

        // Análise de rigor com dados disponíveis
        const diferenca = mediaFutebol - mediaMultimodal;
        const diferencaPercentual = Math.abs((diferenca / Math.max(mediaFutebol, mediaMultimodal, 1)) * 100);

        let analiseTipo, analiseMensagem;

        if (diferenca < -0.1) {
            analiseTipo = 'mais-rigoroso-futebol';
            analiseMensagem = `⚠️ ${diferencaPercentual.toFixed(1)}% mais rigoroso nas avaliações de Futebol`;
        } else if (diferenca > 0.1) {
            analiseTipo = 'mais-rigoroso-multimodal';
            analiseMensagem = `⚠️ ${diferencaPercentual.toFixed(1)}% mais rigoroso nas avaliações de Multimodal`;
        } else {
            analiseTipo = 'equilibrado';
            analiseMensagem = '✅ Rigor similar entre as modalidades';
        }

        // Renderizar o gráfico com dados reais
        container.innerHTML = `
        <div class="comparativo-rigor">
            <!-- Estatísticas do Futebol -->
            <div class="modalidade-stats futebol">
                <div class="modalidade-title">Futebol</div>
                <div class="media-geral media-futebol">${mediaFutebol.toFixed(1)}</div>
                <div class="stats-details">
                    <div class="stat-item">
                        <div class="stat-value">${totalAvaliacoesFutebol}</div>
                        <div class="stat-label">Avaliações</div>
                    </div>
                </div>
            </div>
            
            <!-- Estatísticas do Multimodal -->
            <div class="modalidade-stats multimodal">
                <div class="modalidade-title">Multimodalidades</div>
                <div class="media-geral media-multimodal">${mediaMultimodal.toFixed(1)}</div>
                <div class="stats-details">
                    <div class="stat-item">
                        <div class="stat-value">${totalAvaliacoesMultimodal}</div>
                        <div class="stat-label">Avaliações</div>
                    </div>
                </div>
            </div>
            
            <!-- Gráfico de Barras Comparativo -->
            <div class="grafico-barras-comparativo">
                <h4>Comparativo de Rigor nas Avaliações</h4>
                <div class="barras-container">
                    <div class="barra">
                        <div class="barra-fill futebol" style="height: ${(mediaFutebol / 5) * 100}%">
                            <span class="barra-value">${mediaFutebol.toFixed(1)}</span>
                        </div>
                        <div class="barra-label">Futebol</div>
                    </div>
                    <div class="barra">
                        <div class="barra-fill" style="height: ${(mediaMultimodal / 5) * 100}%">
                            <span class="barra-value">${mediaMultimodal.toFixed(1)}</span>
                        </div>
                        <div class="barra-label">Multimodal</div>
                    </div>
                </div>
            </div>
            
            <!-- Indicador de Rigor -->
            <div class="rigor-indicator">
                <div class="rigor-text">Análise de Rigor</div>
                <div class="rigor-difference ${analiseTipo}">
                    ${analiseMensagem}
                </div>
                <div style="margin-top: 10px; font-size: 0.9em; color: #666;">
                    <small>Baseado em ${totalAvaliacoesFutebol} av. futebol / ${totalAvaliacoesMultimodal} av. multimodal</small>
                </div>
            </div>
        </div>
    `;

        console.log('✅ Gráfico de rigor renderizado com sucesso');
    }

    // Renderizar estatísticas baseadas no ranking filtrado
    function renderizarEstatisticas() {
        const container = document.getElementById('estatisticas-container');
        if (!container) return;

        if (!rankingData || !rankingData.estatisticas) {
            container.innerHTML = `
            <div class="empty-state">
                <p>Nenhuma estatística disponível</p>
            </div>
        `;
            return;
        }

        const { estatisticas, filtros } = rankingData;

        // CORREÇÃO: Calcular estatísticas baseadas no ranking filtrado
        let rankingFiltrado = rankingData.ranking;
        const cargoFiltro = document.getElementById('filtroCargoRanking')?.value;

        if (cargoFiltro && cargoFiltro !== '' && cargoFiltro !== 'geral') {
            rankingFiltrado = aplicarFiltroCargoFrontend(rankingFiltrado);
        }

        const totalFuncionariosFiltrado = rankingFiltrado.length;

        // Calcular médias do ranking filtrado
        const mediaGeralFiltrado = totalFuncionariosFiltrado > 0
            ? rankingFiltrado.reduce((sum, f) => sum + (parseFloat(f.media_geral) || 0), 0) / totalFuncionariosFiltrado
            : 0;

        const funcionariosComFutebol = rankingFiltrado.filter(f => f.media_futebol > 0);
        const mediaFutebolFiltrado = funcionariosComFutebol.length > 0
            ? funcionariosComFutebol.reduce((sum, f) => sum + (parseFloat(f.media_futebol) || 0), 0) / funcionariosComFutebol.length
            : 0;

        const funcionariosComMultimodal = rankingFiltrado.filter(f => f.media_multimodalidades > 0);
        const mediaMultimodalFiltrado = funcionariosComMultimodal.length > 0
            ? funcionariosComMultimodal.reduce((sum, f) => sum + (parseFloat(f.media_multimodalidades) || 0), 0) / funcionariosComMultimodal.length
            : 0;

        container.innerHTML = `
        <div class="estatisticas-grid">
            <div class="estatistica-card">
                <div class="estatistica-valor">${totalFuncionariosFiltrado}</div>
                <div class="estatistica-label">Total de Funcionários</div>
                <div class="estatistica-detalhe">${cargoFiltro ? `Cargo: ${cargoFiltro}` : 'Geral'}</div>
            </div>
            <div class="estatistica-card">
                <div class="estatistica-valor">${mediaGeralFiltrado.toFixed(1)}</div>
                <div class="estatistica-label">Média Geral</div>
                <div class="estatistica-detalhe">Baseado em ${totalFuncionariosFiltrado} funcionários</div>
            </div>
            <div class="estatistica-card">
                <div class="estatistica-valor">${mediaFutebolFiltrado > 0 ? mediaFutebolFiltrado.toFixed(1) : '-'}</div>
                <div class="estatistica-label">Média Futebol</div>
                <div class="estatistica-detalhe">${funcionariosComFutebol.length} funcionários</div>
            </div>
            <div class="estatistica-card">
                <div class="estatistica-valor">${mediaMultimodalFiltrado > 0 ? mediaMultimodalFiltrado.toFixed(1) : '-'}</div>
                <div class="estatistica-label">Média Multi</div>
                <div class="estatistica-detalhe">${funcionariosComMultimodal.length} funcionários</div>
            </div>
        </div>
    `;
    }

    // ============ FIM DAS FUNÇÕES DE RANKING ============

    // Renderizar conteúdo da visualização
    // Atualize a função renderizarConteudo para ser mais informativa
    // Funções auxiliares de cálculo (Escopo Global)
    const calcularMediaCriterio = (idCriterio, modalidade = null) => {
        const targetId = Number(idCriterio);
        let filtradas = avaliacoesVisualizacao.filter(av => av.modalidade && av.modalidade.toUpperCase() !== 'CALIBRADA');
        if (modalidade) {
            filtradas = filtradas.filter(av => av.modalidade && av.modalidade.toUpperCase() === modalidade.toUpperCase());
        }

        const pontuacoes = filtradas.map(av => {
            const detalhe = (av.detalhes || []).find(d => Number(d.id_criterio) === targetId);
            return detalhe ? Number(detalhe.pontuacao) : null;
        }).filter(p => p !== null);

        if (pontuacoes.length === 0) return 0;
        return pontuacoes.reduce((a, b) => a + b, 0) / pontuacoes.length;
    };

    const obterNotaCalibrada = (idCriterio) => {
        const targetId = Number(idCriterio);
        const avaliacaoCalibrada = avaliacoesVisualizacao.find(av =>
            av.modalidade && av.modalidade.toUpperCase() === 'CALIBRADA'
        );
        if (!avaliacaoCalibrada) return null;
        const detalhe = (avaliacaoCalibrada.detalhes || []).find(d => Number(d.id_criterio) === targetId);
        return detalhe ? Number(detalhe.pontuacao) : null;
    };

    function renderizarConteudo() {
        const conteudo = document.getElementById('conteudoVisualizacao');
        if (!conteudo) return;

        if (!funcionarioSelecionado) return;

        const filtroCriterio = document.getElementById('filtroCriterio');
        const criterioFiltro = filtroCriterio ? filtroCriterio.value : '';

        // 1. Filtrar Históricos
        const historicosFiltrados = criterioFiltro
            ? historicos.filter(h => h.topico === criterioFiltro)
            : historicos;

        // 3. Gerar HTML dos Históricos (Preview Amplo)
        let historicosHTML = '';
        if (historicos.length === 0) {
            historicosHTML = `<div class="empty-state"><p>Sem históricos registrados.</p></div>`;
        } else {
            historicosHTML = historicosFiltrados.map(h => `
            <div class="historico-item" onclick="mostrarDetalhesHistorico(${h.id})">
                <div class="historico-header">
                    <div class="historico-topico">${h.topico}</div>
                    <div class="historico-data">${new Date(h.data_evento).toLocaleDateString('pt-BR')}</div>
                </div>
                <div class="historico-evento">${h.evento}</div>
                <div style="font-size: 0.65rem; color: #888; margin-top: 0.1rem; text-transform: capitalize;">👤 ${h.email_mentor ? h.email_mentor.split('@')[0].replace('.', ' ') : ''}</div>
                <div class="historico-preview" style="line-height: 1.2; margin-top: 0.1rem;">
                    <div style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-bottom: 0.05rem;">
                        <span style="font-weight: bold; color: #28a745; font-size: 0.62rem;">FORTES:</span>
                        <span style="font-size: 0.75rem; color: #555;">${h.pontos_fortes ? h.pontos_fortes.replace(/\n/g, ' ').substring(0, 120) : '-'}</span>
                    </div>
                    <div style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                        <span style="font-weight: bold; color: #dc3545; font-size: 0.62rem;">DESENV:</span>
                        <span style="font-size: 0.75rem; color: #555;">${h.pontos_desenvolver ? h.pontos_desenvolver.replace(/\n/g, ' ').substring(0, 120) : '-'}</span>
                    </div>
                </div>
            </div>
        `).join('');
        }

        // 4. Gerar Cards de Médias Consolidadas
        const renderCardMedias = (titulo, modalidade = null, editable = false) => {
            return `
            <div class="avaliacao-card" style="padding: 0.39rem; margin-bottom: 0; ${editable ? 'border: 2px solid #667eea;' : ''}">
                <div class="avaliacao-header" style="margin-bottom: 0.1rem; border-bottom: 1px solid #eee; padding-bottom: 0.1rem;">
                    <div class="avaliacao-modalidade" style="font-size: 0.75rem; font-weight: bold; color: ${editable ? '#764ba2' : '#667eea'}">${titulo} ${editable ? '✎' : ''}</div>
                    <div style="font-size: 0.55rem; color: #888;">CONSOLIDADO</div>
                </div>
                <div class="criterios-grid" style="display: flex; flex-direction: column; gap: 1px;">
                    ${criterios.map(crit => {
                const mediaOriginal = calcularMediaCriterio(crit.id, modalidade);
                const notaCalibFinal = obterNotaCalibrada(crit.id);

                let notaExibicao = mediaOriginal;

                if (editable) {
                    // Se for o card de calibragem, mostra a nota calibrada ou a média total
                    notaExibicao = notaCalibFinal !== null ? notaCalibFinal : calcularMediaCriterio(crit.id, null);
                } else if (notaCalibFinal !== null) {
                    // Se for Futebol/Multi e houver calibragem final, aplica recalibragem automática (distribuição)
                    const mediaFinalTotal = calcularMediaCriterio(crit.id, null);
                    if (mediaFinalTotal > 0) {
                        const delta = notaCalibFinal - mediaFinalTotal;
                        notaExibicao = Math.max(0.5, Math.min(4, mediaOriginal + delta));
                        console.log(`📊 Recalibragem Automática [${titulo} - ${crit.nome}]: Original ${mediaOriginal.toFixed(1)} + Delta ${delta.toFixed(1)} = ${notaExibicao.toFixed(1)}`);
                    }
                }

                return `
                            <div class="criterio-row" style="padding: 0rem 0.28rem; background: #fafafa; border: 1px solid #f5f5f5; margin: 0; min-height: 22px;">
                                <div class="criterio-nome" style="font-size: 1.0rem; flex: 1.5; line-height: 2.0;">${crit.nome}</div>
                                <div style="display: flex; align-items: center; gap: 0.2rem; flex: 1; justify-content: flex-end;">
                                    <div class="nota-display ${editable ? 'editable' : ''}" style="line-height: 0.7;">
                                        ${renderStarsInteractive(notaExibicao, editable, crit.id)}
                                    </div>
                                </div>
                            </div>
                        `;
            }).join('')}
                </div>
            </div>
        `;
        };

        conteudo.innerHTML = `
        <div class="dashboard-profile-header">
            <div class="profile-info">
                <h3>${funcionarioSelecionado.nome}</h3>
                <p>${funcionarioSelecionado.cargo || 'Funcional'} | ${funcionarioSelecionado.departamento || '-'}</p>
            </div>
            <div class="profile-stats">
                <div class="stat-item-mini">
                    <span class="label">Status</span>
                    <span class="value" style="color: #28a745;">Ativo</span>
                </div>
            </div>
        </div>

        <div class="content-grid" style="grid-template-columns: 220px 1fr; gap: 0.1rem;">
            <!-- Coluna 1: Históricos Ampliados -->
            <div class="historicos-panel" style="max-height: calc(100vh - 200px); padding: 0.4rem;">
                <h3 style="font-size: 1rem; margin-bottom: 0.75rem; color: #333;">Históricos</h3>
                <div id="historicosListContainer">
                    ${historicosHTML}
                </div>
            </div>

            <!-- Coluna 2: Quadros de Médias -->
            <div class="dashboard-main-content">
                
                <div class="avaliacoes-grid" style="grid-template-columns: 1fr;">
                    <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.2rem;">
                        ${renderCardMedias('FUTEBOL', 'Futebol')}
                        ${renderCardMedias('MULTIMODALIDADES', 'Multimodalidades')}
                        ${renderCardMedias('MÉDIA FINAL (CALIBRAGEM)', null, true)}
                    </div>
                </div>
            </div>
        </div>
    `;
    }

    // Renderizar estrelas interativas
    function renderStarsInteractive(nota, editable, criterioId) {
        const fullStars = Math.floor(nota);
        let html = '';

        for (let i = 1; i <= 4; i++) {
            const active = i <= fullStars;
            html += `
            <span class="${editable ? 'star-interactive' : ''}" 
                  style="color: ${active ? '#FFD700' : '#ddd'}; font-size: ${editable ? '1rem' : '1.0rem'};"
                  ${editable ? `onclick="salvarCalibragemCriterio(${criterioId}, ${i})"` : ''}>
                ${active ? '★' : '☆'}
            </span>
        `;
        }
        return html;
    }

    // Salvar calibragem por critério
    window.salvarCalibragemCriterio = async function (criterioId, novaNota) {
        console.log(`⭐ Calibrando: Critério ${criterioId} -> Nota ${novaNota}`);
        try {
            // Buscar avaliação calibrada existente
            let avaliacaoCalibrada = avaliacoesVisualizacao.find(av =>
                av.modalidade && av.modalidade.toLowerCase() === 'calibrada'
            );

            let detalhes = [];

            if (avaliacaoCalibrada) {
                console.log('📝 Atualizando avaliação calibrada existente ID:', avaliacaoCalibrada.id);

                // Garantir que trabalhamos com IDs numéricos para comparação
                const targetCriterioId = Number(criterioId);

                // Clonar detalhes existentes incluindo o ID para permitir o PUT
                detalhes = (avaliacaoCalibrada.detalhes || []).map(d => ({
                    id: d.id,
                    id_criterio: Number(d.id_criterio),
                    pontuacao: Number(d.id_criterio) === targetCriterioId ? Number(novaNota) : Number(d.pontuacao)
                }));

                // Se o critério selecionado não estiver na lista de detalhes do objeto calibrado, adicionamos
                if (!detalhes.find(d => Number(d.id_criterio) === targetCriterioId)) {
                    console.log('➕ Adicionando novo critério à avaliação calibrada:', targetCriterioId);
                    detalhes.push({ id_criterio: targetCriterioId, pontuacao: Number(novaNota) });
                }

                const response = await fetch(`${API_BASE}/avaliacoes/${avaliacaoCalibrada.id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify({
                        detalhes: detalhes
                    })
                });

                if (response.ok) {
                    showNotification('Calibragem atualizada!', 'success');
                    await carregarDadosFuncionario();
                } else {
                    const errorData = await response.json().catch(() => ({}));
                    throw new Error(errorData.erro || 'Falha na atualização');
                }
            } else {
                console.log('🆕 Criando nova avaliação calibrada para o funcionário');
                // Criar nova avaliação calibrada
                // Usar as médias atuais como base para todos os critérios
                criterios.forEach(crit => {
                    const pontuacao = crit.id === criterioId
                        ? novaNota
                        : (Math.round(calcularMediaCriterio(crit.id)) || 0);

                    detalhes.push({
                        id_criterio: crit.id,
                        pontuacao: pontuacao
                    });
                });

                const response = await fetch(`${API_BASE}/avaliacoes`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify({
                        id_avaliado: funcionarioSelecionado.id,
                        modalidade: 'Calibrada',
                        comentarios_gerais: 'Calibragem de nota final',
                        detalhes: detalhes
                    })
                });

                if (response.ok) {
                    showNotification('Nota final calibrada!', 'success');
                    await carregarDadosFuncionario();
                } else {
                    const errorData = await response.json().catch(() => ({}));
                    throw new Error(errorData.erro || 'Falha na criação');
                }
            }
        } catch (error) {
            console.error('❌ Erro na calibragem:', error);
            showNotification(`Erro: ${error.message}`, 'error');
        }
    };

    // Renderizar card de avaliação
    function renderizarAvaliacao(avaliacao) {
        // Remover duplicatas de critérios baseado no nome do critério
        const criteriosUnicos = [];
        const nomesVistos = new Set();

        avaliacao.detalhes.forEach(detalhe => {
            if (!nomesVistos.has(detalhe.criterio_nome)) {
                nomesVistos.add(detalhe.criterio_nome);
                criteriosUnicos.push(detalhe);
            }
        });

        return `
        <div class="avaliacao-card" style="padding: 0.5rem; margin-bottom: 0.5rem; border-radius: 8px;">
            <div class="avaliacao-header" style="margin-bottom: 0.25rem; padding-bottom: 0.25rem;">
                <div class="avaliacao-modalidade" style="font-size: 0.8rem; font-weight: bold;">${avaliacao.modalidade}</div>
                <div class="avaliacao-data" style="font-size: 0.75rem; padding: 0.1rem 0.5rem;">${new Date(avaliacao.data_avaliacao).toLocaleDateString('pt-BR')}</div>
            </div>
            <div class="criterios-grid" style="gap: 0.25rem;">
                ${criteriosUnicos.map(detalhe => `
                    <div class="criterio-row" style="padding: 0.25rem 0.5rem; font-size: 0.8rem; border-radius: 4px; display: flex; justify-content: space-between; align-items: center;">
                        <div class="criterio-nome" style="font-size: 1.5rem; flex: 1;">${detalhe.criterio_nome}</div>
                        <div style="display: flex; align-items: center; gap: 0.5rem; flex: 1; justify-content: flex-end;">
                            <span style="font-weight: bold; color: #667eea; font-size: 0.9rem;">${detalhe.pontuacao}</span>
                            <span class="nota-display" style="font-size: 1.2rem; line-height: 1;">${convertToStars(detalhe.pontuacao)}</span>
                        </div>
                    </div>
                `).join('')}
            </div>
            ${avaliacao.comentarios_gerais ? `
                <div style="margin-top: 0.25rem; padding: 0.4rem; background: #fcfcfc; border: 1px solid #eee; border-radius: 4px; font-size: 0.75rem;">
                    <p style="margin: 0; color: #666; font-style: italic;">"${avaliacao.comentarios_gerais.substring(0, 100)}${avaliacao.comentarios_gerais.length > 100 ? '...' : ''}"</p>
                </div>
            ` : ''}
        </div>
    `;
    }

    // Atualizar dashboard
    function updateDashboard() {
        // Mantido para compatibilidade
    }

    // Popular selects
    // Popular selects - FUNÇÃO COMPLETA CORRIGIDA
    // CORREÇÃO: Popular select com modalidades reais das avaliações
    function populateSelects() {
        console.log('🔄 Populando selects...');

        // Select de funcionários para avaliação
        const funcionarioSelect = document.getElementById('funcionarioAvaliado');
        if (funcionarioSelect) {
            funcionarioSelect.innerHTML = '<option value="">Selecione o funcionário</option>';
            funcionarios.forEach(func => {
                const option = document.createElement('option');
                option.value = func.id;
                option.textContent = `${func.nome} - ${func.cargo || 'Sem cargo'}`;
                option.dataset.funcao = func.funcao || '';
                funcionarioSelect.appendChild(option);
            });
            console.log('✅ Select de funcionários para avaliação populado');
        }

        // Select de funcionários para dossiê
        const funcionarioDossieSelect = document.getElementById('funcionarioDossie');
        if (funcionarioDossieSelect) {
            funcionarioDossieSelect.innerHTML = '<option value="">Carregando funcionários...</option>';
        }

        carregarFuncionariosParaDossie();

        // CORREÇÃO: Select de "departamento" agora mostra MODALIDADES das avaliações
        const filtroDepartamentoRanking = document.getElementById('filtroDepartamentoRanking');
        if (filtroDepartamentoRanking) {
            // Obter modalidades únicas das avaliações, excluindo "CALIBRADA" (uso interno)
            const modalidades = [...new Set(
                avaliacoes
                    .map(av => av.modalidade)
                    .filter(m => m && m.toUpperCase() !== 'CALIBRADA')
            )].sort();

            console.log('🎯 Modalidades disponíveis nas avaliações:', modalidades);

            filtroDepartamentoRanking.innerHTML = '<option value="">Todas as modalidades</option>';
            modalidades.forEach(modalidade => {
                const option = document.createElement('option');
                option.value = modalidade; // mantém o valor original para comparação case-insensitive
                // Exibe de forma legível: "FUTEBOL" -> "Futebol"
                const nomeExibicao = modalidade.charAt(0).toUpperCase() + modalidade.slice(1).toLowerCase();
                option.textContent = nomeExibicao;
                filtroDepartamentoRanking.appendChild(option);
            });

            // Se não há modalidades, usar departamentos como fallback
            if (modalidades.length === 0) {
                const departamentos = [...new Set(funcionarios.map(f => f.departamento).filter(d => d))].sort();
                console.log('⚠️ Nenhuma modalidade encontrada, usando departamentos:', departamentos);

                departamentos.forEach(dept => {
                    const option = document.createElement('option');
                    option.value = dept;
                    option.textContent = dept;
                    filtroDepartamentoRanking.appendChild(option);
                });
                console.log('✅ Filtro populado com', departamentos.length, 'departamentos');
            } else {
                console.log('✅ Filtro de modalidade populado com', modalidades.length, 'opções');
            }

            // Adicionar event listener
            filtroDepartamentoRanking.addEventListener('change', carregarRanking);
        }

        // Select de cargo para ranking (mantido igual)
        const filtroCargoRanking = document.getElementById('filtroCargoRanking');
        if (filtroCargoRanking) {
            filtroCargoRanking.innerHTML = `
            <option value="">Geral</option>
            <option value="narrador">Narrador</option>
            <option value="comentarista">Comentarista</option>
        `;
            console.log('✅ Filtro de cargo populado com sucesso');

            filtroCargoRanking.addEventListener('change', carregarRanking);
        }

        // Select de período para ranking
        const filtroPeriodoRanking = document.getElementById('filtroPeriodoRanking');
        if (filtroPeriodoRanking) {
            filtroPeriodoRanking.innerHTML = `
            <option value="todos">Todos os períodos</option>
            <option value="7dias">Últimos 7 dias</option>
            <option value="30dias">Últimos 30 dias</option>
            <option value="90dias">Últimos 90 dias</option>
        `;
            console.log('✅ Filtro de período populado com sucesso');

            filtroPeriodoRanking.addEventListener('change', carregarRanking);
        }

        console.log('🎯 Todos os selects foram populados com sucesso');
    }
    // DEBUG: Verificar modalidades das avaliações
    window.verificarModalidadesAvaliacoes = function () {
        console.log('=== 🎯 MODALIDADES DAS AVALIAÇÕES ===');

        console.log('📊 Total de avaliações:', avaliacoes.length);

        const modalidadesCount = {};
        avaliacoes.forEach(av => {
            const modalidade = av.modalidade || 'Não definida';
            modalidadesCount[modalidade] = (modalidadesCount[modalidade] || 0) + 1;
        });

        console.log('📈 Distribuição por modalidade:');
        Object.keys(modalidadesCount).forEach(modalidade => {
            console.log(`   "${modalidade}": ${modalidadesCount[modalidade]} avaliações`);
        });

        // Verificar funcionários por modalidade
        console.log('\n👥 Funcionários por modalidade:');
        const funcionariosPorModalidade = {};

        avaliacoes.forEach(av => {
            const funcionario = funcionarios.find(f => f.id === av.id_avaliado);
            if (funcionario) {
                const modalidade = av.modalidade || 'Não definida';
                if (!funcionariosPorModalidade[modalidade]) {
                    funcionariosPorModalidade[modalidade] = new Set();
                }
                funcionariosPorModalidade[modalidade].add(funcionario.nome);
            }
        });

        Object.keys(funcionariosPorModalidade).forEach(modalidade => {
            console.log(`\n🎯 "${modalidade}":`);
            Array.from(funcionariosPorModalidade[modalidade]).forEach(nome => {
                console.log(`   - ${nome}`);
            });
        });
    };
    // DEBUG: Testar backend com filtros específicos
    window.testarBackendComFiltros = async function (departamento = '', cargo = '', periodo = '') {
        console.log('=== 🧪 TESTANDO BACKEND COM FILTROS ===');

        const params = new URLSearchParams();
        if (departamento) params.append('departamento', departamento);
        if (cargo) params.append('cargo', cargo);
        if (periodo) params.append('periodo', periodo);

        const url = `${API_BASE}/relatorios/ranking?${params.toString()}`;
        console.log('🔗 URL de teste:', url);

        try {
            const response = await fetch(url, {
                credentials: 'include'
            });
            const data = await response.json();

            console.log('📊 Resposta do backend:');
            console.log('  Status:', response.status);
            console.log('  Filtros aplicados:', data.filtros);
            console.log('  Total funcionários:', data.estatisticas?.total_funcionarios);
            console.log('  Ranking length:', data.ranking?.length);

            if (data.ranking) {
                console.log('  👥 Funcionários no ranking:');
                data.ranking.forEach((func, index) => {
                    console.log(`    ${index + 1}. ${func.nome} | ${func.cargo} | ${func.departamento}`);
                });
            }

            return data;
        } catch (error) {
            console.error('❌ Erro no teste:', error);
            return null;
        }
    };

    // Função para carregar funcionários disponíveis para dossiê
    async function carregarFuncionariosParaDossie() {
        try {
            const response = await fetch(`${API_BASE}/dossies/funcionarios-disponiveis`, {
                credentials: 'include'
            });

            const data = await response.json();
            const funcionarioDossieSelect = document.getElementById('funcionarioDossie');

            if (!funcionarioDossieSelect) return;

            if (data.success) {
                funcionarioDossieSelect.innerHTML = '<option value="">Selecione o funcionário</option>';

                data.funcionarios.forEach(func => {
                    const option = document.createElement('option');
                    option.value = func.id;
                    option.textContent = `${func.nome} - ${func.cargo || 'Sem cargo'}`;
                    funcionarioDossieSelect.appendChild(option);
                });

                if (data.funcionarios.length === 0) {
                    const option = document.createElement('option');
                    option.value = "";
                    option.textContent = "Nenhum funcionário disponível para dossiê";
                    option.disabled = true;
                    funcionarioDossieSelect.appendChild(option);
                }
            } else {
                throw new Error(data.message || 'Erro ao carregar funcionários');
            }

        } catch (error) {
            console.error('Erro ao carregar funcionários para dossiê:', error);

            const funcionarioDossieSelect = document.getElementById('funcionarioDossie');
            if (!funcionarioDossieSelect) return;

            funcionarioDossieSelect.innerHTML = '<option value="">Erro ao carregar funcionários</option>';

            const errorOption = document.createElement('option');
            errorOption.value = "";
            errorOption.textContent = "Recarregue a página ou tente novamente";
            errorOption.disabled = true;
            errorOption.style.color = 'red';
            funcionarioDossieSelect.appendChild(errorOption);
        }
    }
    // DEBUG: Verificar estrutura dos funcionários
    window.verificarEstruturaFuncionarios = function () {
        console.log('=== 🔍 ESTRUTURA DOS FUNCIONÁRIOS ===');
        console.log('Total de funcionários:', funcionarios.length);

        // Agrupar por departamento
        const porDepartamento = {};
        funcionarios.forEach(func => {
            const dept = func.departamento || 'Sem departamento';
            if (!porDepartamento[dept]) porDepartamento[dept] = [];
            porDepartamento[dept].push(func);
        });

        console.log('📊 Por departamento:');
        Object.keys(porDepartamento).forEach(dept => {
            console.log(`  ${dept}: ${porDepartamento[dept].length} funcionários`);
        });

        // Agrupar por cargo
        const porCargo = {};
        funcionarios.forEach(func => {
            const cargo = func.cargo || 'Sem cargo';
            if (!porCargo[cargo]) porCargo[cargo] = [];
            porCargo[cargo].push(func);
        });

        console.log('👔 Por cargo:');
        Object.keys(porCargo).forEach(cargo => {
            console.log(`  "${cargo}": ${porCargo[cargo].length} funcionários`);
        });

        // Verificar funcionários que são narradores
        const narradores = funcionarios.filter(func =>
            func.cargo && func.cargo.toLowerCase().includes('narrador')
        );
        console.log('🎙️ Narradores encontrados:', narradores.length);
        narradores.forEach(n => {
            console.log(`  - ${n.nome} | ${n.cargo} | ${n.departamento}`);
        });

        // Verificar funcionários que são comentaristas
        const comentaristas = funcionarios.filter(func =>
            func.cargo && func.cargo.toLowerCase().includes('comentarista')
        );
        console.log('🗣️ Comentaristas encontrados:', comentaristas.length);
        comentaristas.forEach(c => {
            console.log(`  - ${c.nome} | ${c.cargo} | ${c.departamento}`);
        });
    };

    function filtrarFuncionariosPorFuncao() {
        const filtroFuncao = document.getElementById('filtroFuncaoAvaliacao');
        const funcionarioSelect = document.getElementById('funcionarioAvaliado');

        if (!filtroFuncao || !funcionarioSelect) return;

        funcionarioSelect.innerHTML = '<option value="">Selecione o funcionário</option>';

        let funcionariosFiltrados = funcionarios;

        if (filtroFuncao.value === 'NARRADOR') {
            funcionariosFiltrados = funcionarios.filter(f => f.funcao === 'NARRADOR');
        } else if (filtroFuncao.value === 'COMENTARISTA') {
            funcionariosFiltrados = funcionarios.filter(f =>
                f.funcao === 'COMENTARISTA_JORNALISTA' ||
                f.funcao === 'COMENTARISTA_EX_ATLETA'
            );
        }

        funcionariosFiltrados.forEach(func => {
            const option = document.createElement('option');
            option.value = func.id;
            option.textContent = `${func.nome} - ${func.cargo || 'Sem cargo'}`;
            option.dataset.funcao = func.funcao || '';
            funcionarioSelect.appendChild(option);
        });

        const criteriosAvaliacao = document.getElementById('criteriosAvaliacao');
        if (criteriosAvaliacao) {
            criteriosAvaliacao.innerHTML = '';
        }
    }

    // Popular select da visualização
    function popularSelectVisualizacao() {
        const select = document.getElementById('filtroFuncionarioVis');
        if (!select) return;

        const filtroFuncao = document.getElementById('filtroFuncaoDashboard');
        const funcaoSelecionada = filtroFuncao ? filtroFuncao.value : '';

        select.innerHTML = '<option value="">Selecione um funcionário</option>';

        let funcionariosFiltrados = funcionarios;

        if (funcaoSelecionada === 'NARRADOR') {
            funcionariosFiltrados = funcionarios.filter(f => f.funcao === 'NARRADOR');
        } else if (funcaoSelecionada === 'COMENTARISTA') {
            funcionariosFiltrados = funcionarios.filter(f =>
                f.funcao === 'COMENTARISTA_JORNALISTA' ||
                f.funcao === 'COMENTARISTA_EX_ATLETA'
            );
        }

        funcionariosFiltrados.forEach(func => {
            const option = document.createElement('option');
            option.value = func.id;
            option.textContent = `${func.nome} - ${func.cargo || 'Sem cargo'}`;
            select.appendChild(option);
        });
    }

    // Filtrar funcionários por função na dashboard
    window.filtrarFuncionariosPorFuncaoDashboard = function () {
        popularSelectVisualizacao();

        // Limpar seleção de funcionário
        const filtroFuncionarioVis = document.getElementById('filtroFuncionarioVis');
        if (filtroFuncionarioVis) {
            filtroFuncionarioVis.value = '';
        }

        // Limpar conteúdo
        const conteudoVisualizacao = document.getElementById('conteudoVisualizacao');
        if (conteudoVisualizacao) {
            conteudoVisualizacao.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">👤</div>
                <p>Selecione um funcionário para visualizar seus históricos e avaliações</p>
            </div>
        `;
        }
    }

    // Carregar critérios de avaliação
    function loadCriteriosAvaliacao() {
        const container = document.getElementById('criteriosAvaliacao');
        if (!container) return;

        const funcionarioId = document.getElementById('funcionarioAvaliado')?.value;
        const funcionario = funcionarios.find(f => f.id == funcionarioId);

        if (!funcionario || !funcionario.funcao) {
            container.innerHTML = '<p>Selecione um funcionário para ver os critérios de avaliação.</p>';
            return;
        }

        container.innerHTML = '';

        criterios.forEach(criterio => {
            const texto = textosCriterios.find(t =>
                t.id_criterio === criterio.id && t.funcao === funcionario.funcao
            );

            const criterioDiv = document.createElement('div');
            criterioDiv.className = 'criterio-item';
            criterioDiv.innerHTML = `
            <div class="criterio-header">
                <span class="criterio-nome">${criterio.nome}</span>
            </div>
            ${texto ? `<div class="criterio-descricao">${texto.texto}</div>` : ''}
            <div class="criterio-avaliacao">
                <div class="star-rating" data-criterio="${criterio.id}">
                    <span class="star" data-value="1">⭐</span>
                    <span class="star" data-value="2">⭐</span>
                    <span class="star" data-value="3">⭐</span>
                    <span class="star" data-value="4">⭐</span>
                </div>
                <div class="star-labels">
                    <span>Não Atende</span>
                    <span>Atende Parcialmente</span>
                    <span>Atende</span>
                    <span>Supera</span>
                </div>
                <textarea placeholder="Comentário sobre este critério..." data-criterio="${criterio.id}" rows="2"></textarea>
            </div>
        `;

            container.appendChild(criterioDiv);
        });

        setupStarRating();
    }

    // Setup sistema de estrelas
    function setupStarRating() {
        document.querySelectorAll('.star-rating').forEach(rating => {
            const stars = rating.querySelectorAll('.star');

            stars.forEach(star => {
                star.addEventListener('click', () => {
                    const value = parseInt(star.dataset.value);
                    const criterioId = rating.dataset.criterio;

                    stars.forEach((s, index) => {
                        if (index < value) {
                            s.classList.add('active');
                        } else {
                            s.classList.remove('active');
                        }
                    });

                    rating.dataset.value = value;
                });

                star.addEventListener('mouseenter', () => {
                    const value = parseInt(star.dataset.value);
                    stars.forEach((s, index) => {
                        if (index < value) {
                            s.style.color = '#FFD700';
                        } else {
                            s.style.color = '#ddd';
                        }
                    });
                });
            });

            rating.addEventListener('mouseleave', () => {
                const currentValue = parseInt(rating.dataset.value) || 0;
                stars.forEach((s, index) => {
                    if (index < currentValue) {
                        s.style.color = '#FFD700';
                    } else {
                        s.style.color = '#ddd';
                    }
                });
            });
        });
    }

    // Handle mudança de funcionário
    function handleFuncionarioChange() {
        loadCriteriosAvaliacao();
    }

    // Render funcionários
    function renderFuncionarios() {
        const container = document.getElementById('funcionariosList');
        if (!container) return;

        if (funcionarios.length === 0) {
            container.innerHTML = '<p>Nenhum funcionário cadastrado.</p>';
            return;
        }

        container.innerHTML = '';

        funcionarios.forEach(funcionario => {
            const iniciais = funcionario.nome.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();

            const funcionarioDiv = document.createElement('div');
            funcionarioDiv.className = 'funcionario-card';
            funcionarioDiv.innerHTML = `
            <div class="funcionario-avatar">${iniciais}</div>
            <div class="funcionario-nome">${funcionario.nome}</div>
            <div class="funcionario-cargo">${funcionario.cargo || 'Sem cargo'}</div>
            <div class="funcionario-departamento">${funcionario.departamento || 'Sem departamento'}</div>
        `;

            container.appendChild(funcionarioDiv);
        });
    }

    // Render dossiês
    function renderDossies() {
        const container = document.getElementById('dossiesList');
        if (!container) return;

        if (dossies.length === 0) {
            container.innerHTML = '<p>Nenhum histórico cadastrado.</p>';
            return;
        }

        container.innerHTML = '';

        dossies.forEach(dossie => {
            const dossieDiv = document.createElement('div');
            dossieDiv.className = 'dossie-card';
            dossieDiv.innerHTML = `
            <div class="dossie-header">
                <div>
                    <div class="dossie-titulo">${dossie.topico} - ${dossie.evento}</div>
                    <div class="dossie-funcionario" style="font-weight: bold; color: #667eea;">${dossie.funcionario_nome} <span style="font-weight: normal; color: #999; font-size: 0.8rem;">(${dossie.tipo_evento})</span></div>
                </div>
                <div class="dossie-data">${new Date(dossie.data_evento).toLocaleDateString('pt-BR')}</div>
            </div>
            <div class="dossie-conteudo-novo" style="margin-bottom: 1rem; display: flex; flex-direction: column; gap: 0.4rem;">
                <div style="display: grid; grid-template-columns: 85px 1fr; gap: 0.5rem; align-items: flex-start;">
                    <span style="font-weight: bold; color: #28a745; font-size: 0.75rem;">FORTES:</span>
                    <span style="font-size: 0.85rem; color: #444; line-height: 1.4;">${dossie.pontos_fortes || '-'}</span>
                </div>
                <div style="display: grid; grid-template-columns: 85px 1fr; gap: 0.5rem; align-items: flex-start;">
                    <span style="font-weight: bold; color: #dc3545; font-size: 0.75rem;">DESENV:</span>
                    <span style="font-size: 0.85rem; color: #444; line-height: 1.4;">${dossie.pontos_desenvolver || '-'}</span>
                </div>
            </div>
            <div class="dossie-actions" style="margin-top: auto;">
                <button class="btn btn-secondary btn-sm" onclick="editarDossie(${dossie.id})">Editar</button>
                <button class="btn btn-danger btn-sm" onclick="excluirDossie(${dossie.id})">Excluir</button>
            </div>
        `;

            container.appendChild(dossieDiv);
        });
    }

    // Editar dossiê
    function editarDossie(dossieId) {
        const dossie = dossies.find(d => d.id === dossieId);
        if (!dossie) {
            showNotification('Histórico não encontrado', 'error');
            return;
        }

        const funcionarioDossie = document.getElementById('funcionarioDossie');
        const topicoDossie = document.getElementById('topicoDossie');
        const dataDossie = document.getElementById('dataDossie');
        const EventoDossie = document.getElementById('EventoDossie');
        const tipoDossie = document.getElementById('tipoDossie');
        const conteudoPFDossie = document.getElementById('conteudoPFDossie');
        const conteudoPDDossie = document.getElementById('conteudoPDDossie');
        const dossieModalTitle = document.getElementById('dossieModalTitle');
        const dossieForm = document.getElementById('dossieForm');

        if (funcionarioDossie) funcionarioDossie.value = dossie.id_funcionario;
        if (topicoDossie) topicoDossie.value = dossie.topico;
        if (dataDossie) dataDossie.value = dossie.data_evento;
        if (EventoDossie) EventoDossie.value = dossie.evento;
        if (tipoDossie) tipoDossie.value = dossie.tipo_evento;
        if (conteudoPFDossie) conteudoPFDossie.value = dossie.pontos_fortes;
        if (conteudoPDDossie) conteudoPDDossie.value = dossie.pontos_desenvolver;

        if (dossieModalTitle) dossieModalTitle.textContent = 'Editar Histórico';
        if (dossieForm) dossieForm.dataset.editId = dossieId;

        abrirModalDossie();
    }

    function excluirDossie(dossieId) {
        if (confirm('Tem certeza que deseja excluir este histórico?')) {
            fetch('/api/dossies/' + dossieId, {
                method: 'DELETE',
                credentials: 'include'
            })
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        showNotification('Histórico excluído com sucesso', 'success');
                        dossies = dossies.filter(d => d.id !== dossieId);
                        renderDossies();
                    } else {
                        showNotification('Erro ao excluir: ' + data.message, 'error');
                    }
                })
                .catch(error => {
                    console.error('Erro ao excluir:', error);
                    showNotification('Erro interno ao excluir', 'error');
                });
        }
    }

    // Handle submit funcionário
    async function handleFuncionarioSubmit(e) {
        e.preventDefault();

        const formData = new FormData(e.target);
        const funcionarioData = {
            nome: formData.get('nome'),
            cargo: formData.get('cargo'),
            funcao: formData.get('funcao'),
            departamento: formData.get('departamento'),
            email: formData.get('email')
        };

        try {
            const response = await fetch(`${API_BASE}/funcionarios`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                credentials: 'include',
                body: JSON.stringify(funcionarioData)
            });

            const data = await response.json();

            if (response.ok) {
                showNotification('Funcionário cadastrado com sucesso!', 'success');
                fecharModalFuncionario();
                loadFuncionarios();
                e.target.reset();
            } else {
                showNotification(data.erro || 'Erro ao cadastrar funcionário', 'error');
            }
        } catch (error) {
            console.error('Erro ao cadastrar funcionário:', error);
            showNotification('Erro de conexão', 'error');
        }
    }

    // Handle submit avaliação
    async function handleAvaliacaoSubmit(e) {
        e.preventDefault();

        const funcionarioId = document.getElementById('funcionarioAvaliado')?.value;
        const modalidade = document.getElementById('modalidade')?.value;
        const comentariosGerais = document.getElementById('comentariosGerais')?.value;

        if (!funcionarioId || !modalidade) {
            showNotification('Preencha todos os campos obrigatórios', 'error');
            return;
        }

        const detalhes = [];
        const criteriosAdicionados = new Set(); // Para evitar duplicatas

        document.querySelectorAll('.star-rating').forEach(rating => {
            const criterioId = parseInt(rating.dataset.criterio);
            const pontuacao = parseInt(rating.dataset.value) || 0;
            const comentarioElement = document.querySelector(`textarea[data-criterio="${criterioId}"]`);
            const comentario = comentarioElement ? comentarioElement.value : '';

            // Adicionar apenas se pontuacao > 0 E não foi adicionado ainda
            if (pontuacao > 0 && !criteriosAdicionados.has(criterioId)) {
                detalhes.push({
                    id_criterio: criterioId,
                    pontuacao: pontuacao,
                    comentario: comentario
                });
                criteriosAdicionados.add(criterioId);
                console.log(`✅ Critério ${criterioId} adicionado: ${pontuacao}`);
            } else if (criteriosAdicionados.has(criterioId)) {
                console.log(`⚠️ Critério ${criterioId} duplicado ignorado`);
            }
        });

        console.log(`📊 Total de critérios únicos: ${detalhes.length}`);

        if (detalhes.length === 0) {
            showNotification('Avalie pelo menos um critério', 'error');
            return;
        }

        const avaliacaoData = {
            id_avaliado: parseInt(funcionarioId),
            modalidade: modalidade,
            comentarios_gerais: comentariosGerais,
            detalhes: detalhes
        };

        try {
            const response = await fetch(`${API_BASE}/avaliacoes`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                credentials: 'include',
                body: JSON.stringify(avaliacaoData)
            });

            const data = await response.json();

            if (data.success) {
                showNotification('Avaliação salva com sucesso!', 'success');
                limparFormulario();
                loadAvaliacoes();
            } else {
                showNotification(data.message || 'Erro ao salvar avaliação', 'error');
            }
        } catch (error) {
            console.error('Erro ao salvar avaliação:', error);
            showNotification('Erro de conexão', 'error');
        }
    }
    // Handle submit dossiê
    async function handleDossieSubmit(e) {
        e.preventDefault();

        const formData = new FormData(e.target);
        const editId = e.target.dataset.editId;
        const isEdit = !!editId;

        const dossieData = {
            id_funcionario: parseInt(formData.get('funcionario')),
            topico: formData.get('topico'),
            data_evento: formData.get('Data'),
            evento: formData.get('Evento'),
            tipo_evento: formData.get('Tipo'),
            pontos_fortes: formData.get('conteudoPF'),
            pontos_desenvolver: formData.get('conteudoPD')
        };

        try {
            const url = isEdit ? `${API_BASE}/dossies/${editId}` : `${API_BASE}/dossies`;
            const method = isEdit ? 'PUT' : 'POST';

            const response = await fetch(url, {
                method: method,
                headers: {
                    'Content-Type': 'application/json'
                },
                credentials: 'include',
                body: JSON.stringify(dossieData)
            });

            const data = await response.json();

            if (data.success) {
                showNotification(isEdit ? 'Histórico atualizado com sucesso!' : 'Histórico salvo com sucesso!', 'success');
                fecharModalDossie();
                loadDossies();
                e.target.reset();
                delete e.target.dataset.editId;
            } else {
                showNotification(data.message || 'Erro ao salvar histórico', 'error');
            }
        } catch (error) {
            console.error('Erro ao salvar dossiê:', error);
            showNotification('Erro de conexão', 'error');
        }
    }

    // Limpar formulário de avaliação
    function limparFormulario() {
        const avaliacaoForm = document.getElementById('avaliacaoForm');
        const criteriosAvaliacao = document.getElementById('criteriosAvaliacao');

        if (avaliacaoForm) avaliacaoForm.reset();
        if (criteriosAvaliacao) criteriosAvaliacao.innerHTML = '';

        document.querySelectorAll('.star-rating').forEach(rating => {
            rating.dataset.value = '0';
            rating.querySelectorAll('.star').forEach(star => {
                star.classList.remove('active');
                star.style.color = '#ddd';
            });
        });
    }

    // Modais
    function abrirModalFuncionario() {
        const modal = document.getElementById('funcionarioModal');
        if (modal) {
            modal.classList.add('show');
        }
    }

    function fecharModalFuncionario() {
        const modal = document.getElementById('funcionarioModal');
        if (modal) {
            modal.classList.remove('show');
        }
    }

    function abrirModalDossie() {
        const modal = document.getElementById('dossieModal');
        if (modal) {
            modal.classList.add('show');
        }
    }

    function fecharModalDossie() {
        const modal = document.getElementById('dossieModal');
        const form = document.getElementById('dossieForm');

        if (modal) modal.classList.remove('show');

        if (form) {
            delete form.dataset.editId;
            const dossieModalTitle = document.getElementById('dossieModalTitle');
            if (dossieModalTitle) dossieModalTitle.textContent = 'Novo';
            form.reset();
        }
    }

    // Função para converter nota numérica em estrelas
    function convertToStars(nota) {
        if (nota === null || nota === undefined || nota === '-') {
            return '-';
        }

        const numNota = parseFloat(nota);
        if (isNaN(numNota)) {
            return '-';
        }

        let stars = '';
        const fullStars = Math.floor(numNota);
        const hasHalfStar = (numNota - fullStars) >= 0.5;

        for (let i = 0; i < fullStars; i++) {
            stars += '★';
        }

        if (hasHalfStar) {
            stars += '☆';
        }

        return stars || '-';
    }

    // Notificações
    function showNotification(message, type = 'info') {
        const notifications = document.getElementById('notifications');
        if (!notifications) return;

        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.textContent = message;

        notifications.appendChild(notification);

        setTimeout(() => {
            notification.remove();
        }, 5000);
    }

    // DEBUG: Testar a rota manualmente
    async function testarRotaFuncionariosDossie() {
        try {
            console.log('Testando rota /dossies/funcionarios-disponiveis...');
            const response = await fetch(`${API_BASE}/dossies/funcionarios-disponiveis`, {
                credentials: 'include'
            });
            console.log('Status:', response.status);
            const data = await response.json();
            console.log('Resposta:', data);
            console.log('Funcionários disponíveis:', data.funcionarios ? data.funcionarios.length : 0);
        } catch (error) {
            console.error('Erro no teste:', error);
        }
    }
    // CORREÇÃO: Função para verificar departamentos disponíveis
    window.verificarDepartamentosDisponiveis = function () {
        console.log('=== 🏢 DEPARTAMENTOS DISPONÍVEIS ===');

        // Departamentos dos funcionários carregados
        const departamentosFuncionarios = [...new Set(funcionarios.map(f => f.departamento).filter(d => d))].sort();
        console.log('👥 Departamentos dos funcionários:', departamentosFuncionarios);

        // Departamentos no select
        const selectDepartamento = document.getElementById('filtroDepartamentoRanking');
        const departamentosSelect = Array.from(selectDepartamento?.options || []).map(opt => opt.value).filter(v => v);
        console.log('📋 Departamentos no select:', departamentosSelect);

        // Verificar diferenças
        const diff1 = departamentosFuncionarios.filter(d => !departamentosSelect.includes(d));
        const diff2 = departamentosSelect.filter(d => !departamentosFuncionarios.includes(d));

        if (diff1.length > 0) {
            console.log('❌ Departamentos nos funcionários mas não no select:', diff1);
        }
        if (diff2.length > 0) {
            console.log('❌ Departamentos no select mas não nos funcionários:', diff2);
        }

        if (diff1.length === 0 && diff2.length === 0) {
            console.log('✅ Departamentos consistentes entre funcionários e select');
        }

        return departamentosFuncionarios;
    };
    // Chame esta função no console do navegador para testar
    window.testarRota = testarRotaFuncionariosDossie;
    // DEBUG: Verificar o que o backend está retornando para diferentes departamentos
    window.debugDepartamentosBackend = async function () {
        console.log('=== 🏢 DEBUG DEPARTAMENTOS NO BACKEND ===');

        const departamentos = [
            'Esportes - Futebol',
            'Esportes - Multimodalidades'
        ];

        for (const dept of departamentos) {
            console.log(`\n🔍 Testando departamento: "${dept}"`);
            const url = `/api/relatorios/ranking?departamento=${encodeURIComponent(dept)}`;
            console.log('   URL:', url);

            try {
                const response = await fetch(url, { credentials: 'include' });
                const data = await response.json();

                console.log('   Status:', response.status);
                console.log('   Total funcionários:', data.estatisticas?.total_funcionarios);
                console.log('   Ranking length:', data.ranking?.length);

                if (data.ranking && data.ranking.length > 0) {
                    console.log('   👥 Funcionários retornados:');
                    data.ranking.forEach((func, index) => {
                        console.log(`      ${index + 1}. ${func.nome} | ${func.cargo} | ${func.departamento}`);
                    });
                } else {
                    console.log('   ❌ Nenhum funcionário retornado');
                }

            } catch (error) {
                console.log('   ❌ Erro:', error.message);
            }
        }
    };
    // DEBUG: Verificar dados completos
    window.verificarDadosCompletos = function () {
        console.log('=== 🔍 DADOS COMPLETOS PARA DEBUG ===');

        console.log('👥 Funcionários carregados no frontend:', funcionarios.length);
        console.log('📊 Ranking do backend:', rankingData?.ranking?.length);

        if (rankingData?.ranking) {
            console.log('\n🔍 Detalhes do ranking:');
            rankingData.ranking.forEach((func, index) => {
                const funcCompleto = funcionarios.find(f => f.id === func.id);
                console.log(`   ${index + 1}. ${func.nome} | ID: ${func.id}`);
                console.log(`      Ranking - Cargo: "${func.cargo}" | Depto: "${func.departamento}"`);
                console.log(`      Completo - Cargo: "${funcCompleto?.cargo}" | Depto: "${funcCompleto?.departamento}"`);
            });
        }

        console.log('\n🎯 Filtros atuais:');
        console.log('   Departamento:', document.getElementById('filtroDepartamentoRanking')?.value);
        console.log('   Cargo:', document.getElementById('filtroCargoRanking')?.value);
        console.log('   Período:', document.getElementById('filtroPeriodoRanking')?.value);
    };
    // DEBUG: Verificar se os funcionários estão carregados no frontend
    window.verificarFuncionariosFrontend = function () {
        console.log('=== 🔍 FUNCIONÁRIOS NO FRONTEND ===');
        console.log('Total de funcionários carregados:', funcionarios.length);

        // Verificar funcionários do departamento "Esportes - Multimodalidades"
        const funcionariosMultimodal = funcionarios.filter(f =>
            f.departamento === 'Esportes - Multimodalidades'
        );

        console.log('👥 Funcionários em "Esportes - Multimodalidades":', funcionariosMultimodal.length);
        funcionariosMultimodal.forEach(func => {
            console.log(`   - ${func.nome} | ${func.cargo} | ${func.departamento} | ID: ${func.id}`);
        });

        // Verificar se os IDs do banco estão presentes no frontend
        const idsEsperados = [61, 72, 77, 78]; // IDs do seu banco
        console.log('\n🔍 Verificando IDs específicos:');
        idsEsperados.forEach(id => {
            const func = funcionarios.find(f => f.id == id);
            if (func) {
                console.log(`   ✅ ID ${id}: ${func.nome} | ${func.cargo} | ${func.departamento}`);
            } else {
                console.log(`   ❌ ID ${id}: NÃO ENCONTRADO no frontend`);
            }
        });
    };
    // DEBUG: Função para verificar avaliações e modalidades
    window.debugAvaliacoes = function () {
        console.log('=== 🔍 DEBUG COMPLETO DAS AVALIAÇÕES ===');
        console.log('Total de avaliações:', avaliacoes.length);
        console.log('');

        let contadorFutebol = 0;
        let contadorMultimodal = 0;
        let contadorOutros = 0;

        avaliacoes.forEach((av, index) => {
            console.log(`📝 Avaliação ${index + 1}:`);
            console.log('  ID:', av.id);
            console.log('  Funcionário ID:', av.id_avaliado);
            console.log('  Modalidade RAW:', `"${av.modalidade}"`);
            console.log('  Modalidade (lowercase):', av.modalidade?.toLowerCase());
            console.log('  Data:', av.data_avaliacao);
            console.log('  Nota Geral:', av.pontuacao_geral);

            // Classificar modalidade
            const mod = av.modalidade?.toLowerCase() || '';
            if (mod.includes('futebol')) {
                console.log('  ⚽ CLASSIFICADA COMO: FUTEBOL');
                contadorFutebol++;
            } else if (mod.includes('multi')) {
                console.log('  🎯 CLASSIFICADA COMO: MULTIMODAL');
                contadorMultimodal++;
            } else {
                console.log('  ❓ CLASSIFICADA COMO: OUTRA');
                contadorOutros++;
            }
            console.log('  ---');
        });

        console.log('');
        console.log('📊 RESUMO:');
        console.log(`  ⚽ Futebol: ${contadorFutebol}`);
        console.log(`  🎯 Multimodal: ${contadorMultimodal}`);
        console.log(`  ❓ Outros: ${contadorOutros}`);
        console.log('');
        console.log('💡 Modalidades aceitas pelo sistema:');
        console.log('  - Texto deve conter "futebol" (case insensitive)');
        console.log('  - Texto deve conter "multi" (case insensitive)');
        console.log('');
        console.log('📊 O que o backend está retornando:', rankingData?.estatisticas);
    };

    // DEBUG: Função para testar o backend
    window.debugBackendRanking = async function () {
        console.log('=== 🔍 TESTANDO BACKEND DO RANKING ===');

        try {
            const response = await fetch('/api/relatorios/ranking', {
                credentials: 'include'
            });
            const data = await response.json();

            console.log('📊 Resposta completa do backend:');
            console.log('  Total funcionários:', data.estatisticas?.total_funcionarios);
            console.log('  Média geral:', data.estatisticas?.media_geral_ranking);
            console.log('  Média Futebol:', data.estatisticas?.media_futebol_geral);
            console.log('  Média Multimodal:', data.estatisticas?.media_multimodal_geral);
            console.log('  Total Futebol:', data.estatisticas?.total_avaliacoes_futebol);
            console.log('  Total Multimodal:', data.estatisticas?.total_avaliacoes_multimodal);
            console.log('');
            console.log('📈 Dados do gráfico comparativo:');
            console.log('  Labels:', data.grafico_comparativo?.labels);
            console.log('  Futebol:', data.grafico_comparativo?.futebol);
            console.log('  Multimodal:', data.grafico_comparativo?.multimodalidades);

        } catch (error) {
            console.error('❌ Erro:', error);
        }
    };

    // DEBUG: Verificar modalidades direto da API
    window.verificarModalidadesAPI = async function () {
        console.log('=== 🔍 VERIFICANDO MODALIDADES NA API ===');

        try {
            // Buscar estatísticas de modalidades
            const response = await fetch('/api/relatorios/estatisticas-modalidades', {
                credentials: 'include'
            });
            const data = await response.json();

            console.log('📊 Total de avaliações por modalidade:');
            data.total_avaliacoes_por_modalidade?.forEach(item => {
                console.log(`  "${item.modalidade}": ${item.total} avaliações`);
            });

            console.log('');
            console.log('📈 Média geral por modalidade:');
            data.media_geral_por_modalidade?.forEach(item => {
                console.log(`  "${item.modalidade}": ${item.media}`);
            });

            console.log('');
            console.log('💡 DIAGNÓSTICO:');
            if (data.total_avaliacoes_por_modalidade && data.total_avaliacoes_por_modalidade.length > 0) {
                const modalidades = data.total_avaliacoes_por_modalidade.map(m => m.modalidade);
                console.log('  Modalidades encontradas no banco:', modalidades);

                const temFutebol = modalidades.some(m => m === 'Futebol');
                const temMulti = modalidades.some(m => m === 'Multimodalidades');

                if (!temFutebol && !temMulti) {
                    console.log('  ❌ PROBLEMA: Nenhuma modalidade "Futebol" ou "Multimodalidades" encontrada!');
                    console.log('  📝 As modalidades no banco são:', modalidades);
                    console.log('  ⚠️ O backend espera exatamente "Futebol" e "Multimodalidades"');
                } else {
                    console.log('  ✅ Modalidades corretas encontradas!');
                }
            } else {
                console.log('  ❌ Nenhuma avaliação com modalidade encontrada!');
            }

        } catch (error) {
            console.error('❌ Erro:', error);
        }
    };
    // DEBUG: Verificar funcionários e filtros
    window.debugFuncionariosEFiltros = function () {
        console.log('=== 🔍 DEBUG FUNCIONÁRIOS E FILTROS ===');

        // Verificar funcionários carregados
        console.log('👥 Total de funcionários carregados:', funcionarios.length);

        // Verificar funcionários que atendem aos filtros atuais
        const departamentoFiltro = document.getElementById('filtroDepartamentoRanking')?.value;
        const cargoFiltro = document.getElementById('filtroCargoRanking')?.value;

        console.log('🎯 Filtros atuais:', { departamento: departamentoFiltro, cargo: cargoFiltro });

        const funcionariosFiltrados = funcionarios.filter(func => {
            const matchDepartamento = !departamentoFiltro || func.departamento === departamentoFiltro;
            const matchCargo = !cargoFiltro ||
                (cargoFiltro === 'narrador' && func.cargo?.toLowerCase().includes('narrador')) ||
                (cargoFiltro === 'comentarista' && func.cargo?.toLowerCase().includes('comentarista'));
            return matchDepartamento && matchCargo;
        });

        console.log('📊 Funcionários que atendem aos filtros:', funcionariosFiltrados.length);
        funcionariosFiltrados.forEach(func => {
            console.log(`   - ${func.nome} | ${func.cargo} | ${func.departamento}`);
        });

        // Verificar dados do ranking retornado
        if (rankingData && rankingData.ranking) {
            console.log('📈 Ranking retornado:', rankingData.ranking.length, 'funcionários');
            rankingData.ranking.forEach((func, index) => {
                console.log(`   ${index + 1}. ${func.nome} | ${func.cargo} | ${func.departamento} | Média: ${func.media_geral}`);
            });
        }
    };
    // DEBUG: Verificar funcionários disponíveis
    window.verificarFuncionariosDisponiveis = function () {
        console.log('=== 🔍 FUNCIONÁRIOS DISPONÍVEIS ===');

        // Verificar todos os funcionários
        console.log('👥 Total de funcionários:', funcionarios.length);

        // Agrupar por departamento e cargo
        const agrupamento = {};

        funcionarios.forEach(func => {
            const dept = func.departamento || 'Sem departamento';
            const cargo = func.cargo || 'Sem cargo';

            if (!agrupamento[dept]) agrupamento[dept] = {};
            if (!agrupamento[dept][cargo]) agrupamento[dept][cargo] = [];

            agrupamento[dept][cargo].push(func);
        });

        console.log('📊 Agrupamento por Departamento e Cargo:');
        Object.keys(agrupamento).sort().forEach(dept => {
            console.log(`\n🏢 ${dept}:`);
            Object.keys(agrupamento[dept]).sort().forEach(cargo => {
                console.log(`   👔 ${cargo}: ${agrupamento[dept][cargo].length} funcionários`);
                agrupamento[dept][cargo].forEach(func => {
                    console.log(`      - ${func.nome} (ID: ${func.id})`);
                });
            });
        });

        // Verificar combinações possíveis
        console.log('\n🎯 COMBINAÇÕES POSSÍVEIS:');
        const departamentos = [...new Set(funcionarios.map(f => f.departamento).filter(d => d))].sort();
        const cargos = [...new Set(funcionarios.map(f => f.cargo).filter(c => c))].sort();

        departamentos.forEach(dept => {
            cargos.forEach(cargo => {
                const count = funcionarios.filter(f =>
                    f.departamento === dept && f.cargo === cargo
                ).length;
                if (count > 0) {
                    console.log(`   ✅ ${dept} + ${cargo}: ${count} funcionários`);
                }
            });
        });
    };
    // DEBUG: Sugerir combinações de filtros
    window.sugerirCombinacoesFiltros = function () {
        console.log('=== 💡 SUGESTÕES DE COMBINAÇÕES ===');

        const departamentos = [...new Set(funcionarios.map(f => f.departamento).filter(d => d))].sort();
        const cargos = ['narrador', 'comentarista']; // Filtros disponíveis

        console.log('🔍 Testando combinações...');

        let combinacoesValidas = [];

        departamentos.forEach(dept => {
            cargos.forEach(cargo => {
                // Verificar se há funcionários que correspondem ao filtro de cargo
                const funcionariosFiltrados = funcionarios.filter(func => {
                    const matchDepartamento = func.departamento === dept;
                    const matchCargo = func.cargo &&
                        ((cargo === 'narrador' && func.cargo.toLowerCase().includes('narrador')) ||
                            (cargo === 'comentarista' && func.cargo.toLowerCase().includes('comentarista')));
                    return matchDepartamento && matchCargo;
                });

                if (funcionariosFiltrados.length > 0) {
                    combinacoesValidas.push({
                        departamento: dept,
                        cargo: cargo,
                        count: funcionariosFiltrados.length,
                        funcionarios: funcionariosFiltrados.map(f => f.nome)
                    });
                }
            });
        });

        if (combinacoesValidas.length > 0) {
            console.log('✅ COMBINAÇÕES VÁLIDAS ENCONTRADAS:');
            combinacoesValidas.forEach(combo => {
                console.log(`\n🎯 ${combo.departamento} + ${combo.cargo}:`);
                console.log(`   👥 ${combo.count} funcionários:`);
                combo.funcionarios.forEach(nome => {
                    console.log(`      - ${nome}`);
                });
            });
        } else {
            console.log('❌ Nenhuma combinação válida encontrada com os filtros atuais');
            console.log('💡 Tente usar apenas um filtro por vez');
        }

        return combinacoesValidas;
    };
    // DEBUG: Testar filtros individuais
    window.testarFiltrosIndividuais = function () {
        console.log('=== 🧪 TESTANDO FILTROS INDIVIDUAIS ===');

        // Testar apenas departamento
        console.log('\n🏢 APENAS DEPARTAMENTO:');
        const departamentos = [...new Set(funcionarios.map(f => f.departamento).filter(d => d))].sort();
        departamentos.forEach(dept => {
            const count = funcionarios.filter(f => f.departamento === dept).length;
            console.log(`   ${dept}: ${count} funcionários`);
        });

        // Testar apenas cargo (narrador)
        console.log('\n🎙️ APENAS NARRADORES:');
        const narradores = funcionarios.filter(f =>
            f.cargo && f.cargo.toLowerCase().includes('narrador')
        );
        console.log(`   Total: ${narradores.length} narradores`);
        narradores.forEach(n => {
            console.log(`   - ${n.nome} | ${n.departamento} | ${n.cargo}`);
        });

        // Testar apenas cargo (comentarista)
        console.log('\n🗣️ APENAS COMENTARISTAS:');
        const comentaristas = funcionarios.filter(f =>
            f.cargo && f.cargo.toLowerCase().includes('comentarista')
        );
        console.log(`   Total: ${comentaristas.length} comentaristas`);
        comentaristas.forEach(c => {
            console.log(`   - ${c.nome} | ${c.departamento} | ${c.cargo}`);
        });
    };
    // DEBUG: Testar especificamente o filtro de cargo
    window.testarFiltroCargoBackend = async function () {
        console.log('=== 🧪 TESTE ESPECÍFICO DO FILTRO DE CARGO ===');

        // Teste 1: Apenas cargo narrador
        console.log('\n🔍 TESTE 1: Apenas cargo="narrador"');
        const response1 = await fetch('/api/relatorios/ranking?cargo=narrador', {
            credentials: 'include'
        });
        const data1 = await response1.json();
        console.log('   Filtros retornados:', data1.filtros);
        console.log('   Total funcionários:', data1.estatisticas?.total_funcionarios);
        console.log('   Cargo nos filtros?', 'cargo' in data1.filtros);

        // Teste 2: Apenas cargo comentarista  
        console.log('\n🔍 TESTE 2: Apenas cargo="comentarista"');
        const response2 = await fetch('/api/relatorios/ranking?cargo=comentarista', {
            credentials: 'include'
        });
        const data2 = await response2.json();
        console.log('   Filtros retornados:', data2.filtros);
        console.log('   Total funcionários:', data2.estatisticas?.total_funcionarios);
        console.log('   Cargo nos filtros?', 'cargo' in data2.filtros);

        // Teste 3: Departamento + cargo
        console.log('\n🔍 TESTE 3: departamento + cargo');
        const response3 = await fetch('/api/relatorios/ranking?departamento=Esportes+-+Futebol&cargo=comentarista', {
            credentials: 'include'
        });
        const data3 = await response3.json();
        console.log('   Filtros retornados:', data3.filtros);
        console.log('   Total funcionários:', data3.estatisticas?.total_funcionarios);
        console.log('   Cargo nos filtros?', 'cargo' in data3.filtros);

        // Verificar se o backend está recebendo o parâmetro cargo
        console.log('\n🔍 DIAGNÓSTICO:');
        const temCargoNosFiltros = [data1, data2, data3].some(data => 'cargo' in data.filtros);
        if (!temCargoNosFiltros) {
            console.log('❌ PROBLEMA IDENTIFICADO: O backend não está processando o parâmetro "cargo"');
            console.log('💡 Possíveis causas:');
            console.log('   1. O backend não reconhece o parâmetro "cargo"');
            console.log('   2. O parâmetro está com nome diferente no backend');
            console.log('   3. A rota /api/relatorios/ranking não implementa filtro por cargo');
        } else {
            console.log('✅ Backend está processando o filtro de cargo');
        }
    };
    // DEBUG: Testar diferentes nomes de parâmetro para cargo
    window.testarNomesParametroCargo = async function () {
        console.log('=== 🔤 TESTANDO DIFERENTES NOMES DE PARÂMETRO ===');

        const parametrosTeste = [
            'cargo',
            'funcao',
            'role',
            'position',
            'tipo'
        ];

        for (const param of parametrosTeste) {
            console.log(`\n🔍 Testando parâmetro: "${param}"`);
            const url = `/api/relatorios/ranking?${param}=narrador`;
            console.log('   URL:', url);

            try {
                const response = await fetch(url, {
                    credentials: 'include'
                });
                const data = await response.json();
                console.log('   Status:', response.status);
                console.log('   Filtros retornados:', data.filtros);
                console.log('   Total funcionários:', data.estatisticas?.total_funcionarios);

                // Verificar se o parâmetro aparece nos filtros retornados
                if (param in data.filtros) {
                    console.log(`   ✅ SUCESSO: Parâmetro "${param}" é reconhecido!`);
                    return param;
                }
            } catch (error) {
                console.log('   ❌ Erro:', error.message);
            }
        }

        console.log('\n❌ Nenhum dos parâmetros foi reconhecido pelo backend');
        return null;
    };
    // SOLUÇÃO TEMPORÁRIA: Filtro de cargo no frontend
    // SOLUÇÃO: Filtro de cargo no frontend (já que o backend não suporta)
    // SOLUÇÃO CORRIGIDA: Filtro de cargo no frontend
    // SOLUÇÃO CORRIGIDA: Filtro que busca o cargo nos dados completos dos funcionários
    window.aplicarFiltroCargoFrontend = function (ranking) {
        const cargoFiltro = document.getElementById('filtroCargoRanking')?.value;

        if (!cargoFiltro || cargoFiltro === '' || cargoFiltro === 'geral') {
            return ranking;
        }

        console.log('🎯 Aplicando filtro de cargo no frontend:', cargoFiltro);
        console.log('📊 Ranking antes do filtro:', ranking.length, 'funcionários');

        const rankingFiltrado = ranking.filter(funcionario => {
            // CORREÇÃO: Se o cargo não veio no ranking, buscar nos dados completos dos funcionários
            let cargo = funcionario.cargo;

            if (!cargo || cargo === 'undefined' || cargo === 'null') {
                // Buscar o cargo nos dados completos dos funcionários
                const funcionarioCompleto = funcionarios.find(f => f.id === funcionario.id);
                cargo = funcionarioCompleto?.cargo;
                console.log(`   🔍 Cargo não encontrado no ranking para ${funcionario.nome}, buscando nos dados completos:`, cargo);
            }

            if (!cargo) return false;

            const cargoLower = cargo.toLowerCase();

            if (cargoFiltro === 'narrador') {
                return cargoLower.includes('narrador');
            } else if (cargoFiltro === 'comentarista') {
                return cargoLower.includes('comentarista');
            }
            return true;
        });

        console.log('📊 Ranking após filtro:', rankingFiltrado.length, 'funcionários');

        if (rankingFiltrado.length > 0) {
            console.log('👥 Funcionários no ranking filtrado:');
            rankingFiltrado.forEach((func, index) => {
                const cargoCompleto = funcionarios.find(f => f.id === func.id)?.cargo;
                console.log(`   ${index + 1}. ${func.nome} | ${cargoCompleto} | ${func.departamento}`);
            });
        }

        return rankingFiltrado;
    };

    // Atualizar a função renderizarRanking para incluir filtro frontend
    function renderizarRanking() {
        const container = document.getElementById('ranking-container');
        if (!container) return;

        if (!rankingData || !rankingData.ranking || rankingData.ranking.length === 0) {
            container.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">📊</div>
                <p>Nenhum dado de ranking disponível para os filtros selecionados</p>
            </div>
        `;
            return;
        }

        // CORREÇÃO: Aplicar filtro de cargo no frontend
        let ranking = rankingData.ranking;
        const cargoFiltro = document.getElementById('filtroCargoRanking')?.value;
        ranking = aplicarFiltroCargoFrontend(ranking);

        if (ranking.length === 0) {
            const departamentoFiltro = document.getElementById('filtroDepartamentoRanking')?.value || 'Todos';
            container.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">👥</div>
                <h4>Nenhum funcionário encontrado</h4>
                <p>Não há correspondências para os filtros aplicados:</p>
                <div class="filter-summary">
                    <div>🏢 Departamento: <strong>${departamentoFiltro}</strong></div>
                    <div>👔 Cargo: <strong>${cargoFiltro === 'narrador' ? 'Narrador' : cargoFiltro === 'comentarista' ? 'Comentarista' : 'Geral'}</strong></div>
                    <div>📅 Período: <strong>${document.getElementById('filtroPeriodoRanking')?.value || 'Todos'}</strong></div>
                </div>
                <div style="margin-top: 1rem;">
                    <button class="btn btn-primary" onclick="document.getElementById('filtroCargoRanking').value = ''; carregarRanking();">
                        Limpar Filtro de Cargo
                    </button>
                </div>
            </div>
        `;
            return;
        }

        let html = `
        <div class="ranking-table-container">
            <div class="ranking-header">
                <h3>Ranking de Desempenho</h3>
                <div class="filter-indicators">
                    ${cargoFiltro ? `<span class="filter-badge">Cargo: ${cargoFiltro === 'narrador' ? 'Narrador' : 'Comentarista'}</span>` : ''}
                    <span class="total-badge">${ranking.length} funcionário(s)</span>
                </div>
            </div>
            <table class="ranking-table">
                <thead>
                    <tr>
                        <th class="col-posicao">Posição</th>
                        <th class="col-funcionario">Funcionário</th>
                        <th class="col-cargo">Cargo</th>
                        <th class="col-departamento">Departamento</th>
                        <th class="col-media">Média Geral</th>
                        <th class="col-modalidade">Futebol</th>
                        <th class="col-modalidade">Multimodal</th>
                        <th class="col-avaliacoes">Avaliações</th>
                    </tr>
                </thead>
                <tbody>
    `;

        ranking.forEach((funcionario, index) => {
            const fotoHtml = funcionario.foto_url
                ? `<img src="${funcionario.foto_url}" class="foto-funcionario-ranking" alt="${funcionario.nome}">`
                : `<div class="avatar-fallback">${funcionario.nome.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()}</div>`;

            html += `
            <tr class="ranking-row" onclick="verDetalhesFuncionario(${funcionario.id})">
                <td class="col-posicao">
                    <div class="posicao-badge posicao-${index + 1}">
                        ${index + 1}º
                    </div>
                </td>
                <td class="col-funcionario">
                    <div class="funcionario-info">
                        ${fotoHtml}
                        <div class="funcionario-detalhes">
                            <div class="funcionario-nome">${funcionario.nome}</div>
                        </div>
                    </div>
                </td>
                <td class="col-cargo">${funcionario.cargo || '-'}</td>
                <td class="col-departamento">${funcionario.departamento || '-'}</td>
                <td class="col-media">
                    <div class="media-geral">${funcionario.media_geral}</div>
                </td>
                <td class="col-modalidade">
                    <div class="nota-modalidade ${funcionario.media_futebol ? 'com-nota' : 'sem-nota'}">
                        ${funcionario.media_futebol || '-'}
                    </div>
                </td>
                <td class="col-modalidade">
                    <div class="nota-modalidade ${funcionario.media_multimodalidades ? 'com-nota' : 'sem-nota'}">
                        ${funcionario.media_multimodalidades || '-'}
                    </div>
                </td>
                <td class="col-avaliacoes">
                    <div class="total-avaliacoes">${funcionario.total_avaliacoes}</div>
                </td>
            </tr>
        `;
        });

        html += `
                </tbody>
            </table>
        </div>
    `;

        container.innerHTML = html;
    }



    // Adicionar botão para limpar filtros
    window.limparFiltrosRanking = function () {
        document.getElementById('filtroDepartamentoRanking').value = '';
        document.getElementById('filtroCargoRanking').value = '';
        document.getElementById('filtroCriterioRanking').value = '';
        document.getElementById('filtroPeriodoRanking').value = 'todos';
        carregarRanking();
    };


} // Fim do bloco de proteção contra recarregamento