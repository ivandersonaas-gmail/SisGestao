import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../../services/api';
import { Modal } from '../../components/UI/Modal';
import { DEFAULT_ARMARIOS, classifyTypeHeuristic } from '../../utils/armarioClassifier';

export function ProcessTypes() {
  const [data, setData] = useState([]);
  const [armarios, setArmarios] = useState(DEFAULT_ARMARIOS);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [cur, setCur] = useState({ id: null, name: '', active: true, prazo_legal_dias: 60, default_armario_id: '' });

  const loadData = async () => {
    setLoading(true);
    try {
      const [res, armRes] = await Promise.all([
        api.getAllProcessTypes(),
        api.getArmarios()
      ]);
      setData(res);
      setArmarios(armRes?.data?.length ? armRes.data : DEFAULT_ARMARIOS);
    } catch(e) {
      alert('Erro: ' + e.message);
    } finally { setLoading(false); }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      api.getAllProcessTypes(),
      api.getArmarios()
    ])
      .then(([res, armRes]) => {
        if (!active) return;
        setData(res);
        setArmarios(armRes?.data?.length ? armRes.data : DEFAULT_ARMARIOS);
      })
      .catch(e => {
        if (active) alert('Erro: ' + e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const armarioById = useMemo(
    () => Object.fromEntries(armarios.map(a => [a.id, a])),
    [armarios]
  );

  const resolveArmarioName = (d) => {
    const id = d.default_armario_id || classifyTypeHeuristic(d.name);
    return armarioById[id]?.name || 'Padrão automático';
  };

  const handleSave = async () => {
    try {
      const payload = {
        ...cur,
        default_armario_id: cur.default_armario_id || null
      };
      await api.saveProcessType(payload);
      setModalOpen(false);
      loadData();
    } catch(err) { alert('Erro: ' + err.message); }
  };

  return (
    <>
      <div className="card">
        <div className="card-title">
          Tipos de Processo
          <button
            className="btn btn-primary btn-sm"
            onClick={() => {
              setCur({ id: null, name: '', active: true, prazo_legal_dias: 60, default_armario_id: '' });
              setModalOpen(true);
            }}
          >
            + Novo Tipo
          </button>
        </div>
        {loading ? <div className="empty">Carregando...</div> : (
          <table className="rt">
            <thead>
              <tr>
                <th>Nome / Descrição</th>
                <th>Armário Padrão</th>
                <th>Prazo Legal</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.map(d => (
                <tr key={d.id} className="clickable" onClick={() => { setCur({ ...d, default_armario_id: d.default_armario_id || '' }); setModalOpen(true); }}>
                  <td data-label="Nome">{d.name}</td>
                  <td data-label="Armário Padrão">
                    <span className="badge b-blue">{resolveArmarioName(d)}</span>
                  </td>
                  <td data-label="Prazo Legal">{d.prazo_legal_dias || 60} dias úteis</td>
                  <td data-label="Status">{d.active ? <span className="badge b-green">Ativo</span> : <span className="badge b-red">Inativo</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {modalOpen && (
        <Modal title={cur.id ? "Editar Tipo" : "Novo Tipo"} onClose={() => setModalOpen(false)}
          footer={<><button className="btn btn-outline" onClick={() => setModalOpen(false)}>Cancelar</button><button className="btn btn-primary" onClick={handleSave}>Salvar</button></>}
        >
          <div className="fg" style={{marginBottom: 10}}>
            <label>Descrição</label>
            <input value={cur.name} onChange={e => setCur({...cur, name: e.target.value})} />
          </div>
          <div className="fg" style={{marginBottom: 10}}>
            <label>Armário Padrão</label>
            <select
              value={cur.default_armario_id || ''}
              onChange={e => setCur({...cur, default_armario_id: e.target.value})}
            >
              <option value="">Automático ({armarioById[classifyTypeHeuristic(cur.name)]?.name || 'Regra padrão'})</option>
              {armarios.map(a => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
          <div className="fg" style={{marginBottom: 10}}>
            <label>Prazo Legal (dias úteis)</label>
            <input type="number" min="1" value={cur.prazo_legal_dias || 60} onChange={e => setCur({...cur, prazo_legal_dias: parseInt(e.target.value) || 60})} />
          </div>
          <label style={{display: 'flex', alignItems: 'center', gap: 6, marginTop: 15, cursor: 'pointer', fontSize: 13}}>
            <input type="checkbox" checked={cur.active} onChange={e => setCur({...cur, active: e.target.checked})} style={{width:'auto'}} /> Ativo
          </label>
        </Modal>
      )}
    </>
  );
}
