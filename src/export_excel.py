import sqlite3
import pandas as pd

conn = sqlite3.connect(r"C:\Users\ligomes\Downloads\sistema-Empresa-dashboard-relatorios (2) (1)\sistema-Empresa-dashboard-relatorios-corrigido\avaliacao-funcionarios\src\database\app.db")

query = """
SELECT 
    a.id AS avaliacao_id,
    a.id_avaliado,
    f1.nome AS nome_avaliado,
    a.email_avaliador,
    f2.nome AS nome_avaliador,
    a.modalidade,
    a.data_avaliacao,
    a.pontuacao_geral,
    a.comentarios_gerais,
    a.status
FROM avaliacoes a
LEFT JOIN funcionarios f1
    ON a.id_avaliado = f1.id
LEFT JOIN funcionarios f2
    ON a.email_avaliador = f2.email
"""

df = pd.read_sql_query(query, conn)
df.to_excel("saida_com_nomes.xlsx", index=False)

print("ExportaÃ§Ã£o concluÃ­da: saida_com_nomes.xlsx")

