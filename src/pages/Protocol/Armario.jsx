import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';
import { Badge } from '../../components/UI/Badge';
import { Modal } from '../../components/UI/Modal';
import {
  DEFAULT_ARMARIOS,
  groupProcessesByArmario,
  isStaleInArmario,
  resolveProcessArmarioId
} from '../../utils/armarioClassifier';

export function Armario() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [arm, setArm] = useState([]);
  const [types, setTypes] = useState([]);
  const [armarios, setArmarios] = useState(DEFAULT_ARMARIOS);
  const [armariosPersisted, setArmariosPersisted] = useState(true);
  const [activeTab, setActiveTab] = useState('residencial');
  const [discrepancies, setDiscrepancies] = useState([]);
  const [showDiscrepancies, setShowDiscrepancies] = useState(false);

  const [typeFilter, setTypeFilter] = useState('');
  const [onlyStale, setOnlyStale] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [hasSearched, setHasSearched] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);

  // Modal de transferência entre armários
  const [transferModal, setTransferModal] = useState({ open: false, items: [], targetId: '', reason: '', saving: false });

  // Modal de gerenciamento/renomeação de armários
  const [manageModal, setManageModal] = useState({ open: false, drafts: [], newName: '', newDesc: '', newColor: '#534AB7', saving: false });

  const isAnalyst = user.role === 'analyst';
  const canManageArmarios = user.role === 'admin' || user.role === 'secretary';

  const loadData = async (customStart = startDate, customEnd = endDate) => {
    setLoading(true);
    try {
      const [data, fetchedTypes, armRes, disc] = await Promise.all([
        api.armario({ startDate: customStart, endDate: customEnd }),
        api.getProcessTypes(),
        api.getArmarios(),
        canManageArmarios ? api.getArmarioDiscrepancies() : Promise.resolve([])
      ]);
      setArm(data);
      setTypes(fetchedTypes);
      const list = armRes?.data?.length ? armRes.data : DEFAULT_ARMARIOS;
      setArmarios(list);
      setArmariosPersisted(Boolean(armRes?.persisted));
      setDiscrepancies(disc || []);
      setActiveTab(prev => (prev === 'TODOS' || list.some(a => a.id === prev) ? prev : list[0].id));
      setHasSearched(true);
    } catch (e) {
      console.error(e);
      alert('Erro ao carregar armário: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      api.armario({ startDate: '', endDate: '' }),
      api.getProcessTypes(),
      api.getArmarios(),
      canManageArmarios ? api.getArmarioDiscrepancies() : Promise.resolve([])
    ])
      .then(([data, fetchedTypes, armRes, disc]) => {
        if (!active) return;
        setArm(data);
        setTypes(fetchedTypes);
        const list = armRes?.data?.length ? armRes.data : DEFAULT_ARMARIOS;
        setArmarios(list);
        setArmariosPersisted(Boolean(armRes?.persisted));
        setDiscrepancies(disc || []);
        setActiveTab(prev => (prev === 'TODOS' || list.some(a => a.id === prev) ? prev : list[0].id));
        setHasSearched(true);
      })
      .catch(e => {
        console.error(e);
        if (active) alert('Erro ao carregar armário: ' + e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setPeriodDates = (tipo) => {
    const h = new Date();
    let s, e;
    if (tipo === 'hoje') {
      s = e = h;
    } else if (tipo === 'semana') {
      e = h;
      s = new Date(h);
      const day = s.getDay();
      s.setDate(s.getDate() - day + (day === 0 ? -6 : 1));
    } else if (tipo === 'mes') {
      e = h;
      s = new Date(h.getFullYear(), h.getMonth(), 1);
    }

    setStartDate(s.toLocaleDateString('sv-SE'));
    setEndDate(e.toLocaleDateString('sv-SE'));
  };

  const handleAssumir = async (id) => {
    try {
      await api.updateProcess(id, { assigned_to: user.id });
      await api.addMovement(id, 'EM_ANALISE', `Processo assumido por ${user.name}.`, user);
      await api.log('ASSUMIDO', `Processo`, `Analista: ${user.name}`, user);
      navigate(`/proc/${id}`);
    } catch (e) {
      alert('Erro: ' + e.message);
    }
  };

  const handleSearch = async () => {
    setSelectedIds([]);
    await loadData(startDate, endDate);
  };

  const grouped = useMemo(
    () => groupProcessesByArmario(arm, armarios, types),
    [arm, armarios, types]
  );

  const armarioById = useMemo(
    () => Object.fromEntries(armarios.map(a => [a.id, a])),
    [armarios]
  );

  const activeArmarioObj = activeTab === 'TODOS' ? null : armarioById[activeTab] || null;

  const baseListForTab = useMemo(() => {
    if (activeTab === 'TODOS') return arm;
    return grouped.byArmario[activeTab] || [];
  }, [arm, grouped, activeTab]);

  const filteredArm = useMemo(() => {
    const q = search.toLowerCase();
    return baseListForTab.filter(p => {
      const matchesSearch =
        (p.protocol || '').toLowerCase().includes(q) ||
        (p.requester || '').toLowerCase().includes(q);
      const matchesType = typeFilter
        ? (typeFilter === 'Comercial' ? (p.type || '').toLowerCase().includes('comercial') : p.type === typeFilter)
        : true;
      const matchesStale = onlyStale ? isStaleInArmario(p).isStale : true;
      return matchesSearch && matchesType && matchesStale;
    });
  }, [baseListForTab, search, typeFilter, onlyStale]);

  const selectedProcesses = useMemo(
    () => filteredArm.filter(p => selectedIds.includes(p.id)),
    [filteredArm, selectedIds]
  );

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredArm.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredArm.map(p => p.id));
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    setSelectedIds([]);
  };

  const handlePrint = () => {
    if (filteredArm.length === 0) {
      alert('Não há processos para gerar o relatório.');
      return;
    }
    if (selectedIds.length === 0) {
      alert('Selecione os processos que deseja incluir no relatório.');
      return;
    }
    window.print();
  };

  const handleWaSend = () => {
    if (selectedIds.length === 0) {
      alert('Selecione pelo menos um processo para enviar via WhatsApp.');
      return;
    }

    const tabLabel = activeArmarioObj ? activeArmarioObj.name : 'Todos os Armários';
    const lines = [];
    lines.push(`📦 *${tabLabel.toUpperCase()} — ${new Date().toLocaleDateString('pt-BR')}*`);
    lines.push(`_Processos aguardando análise_`);
    lines.push('');

    selectedProcesses.forEach(p => {
      lines.push(`• *${p.protocol}* — ${p.requester}`);
      lines.push(`  ↳ _${p.type}_`);
    });

    lines.push('');
    lines.push(`📊 *Total: ${selectedIds.length} processo(s)*`);
    lines.push(`_Enviado pelo SisGestão_`);

    const text = lines.join('\n');
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  const openTransferModal = (items) => {
    if (!items || items.length === 0) return;
    const firstArmId = resolveProcessArmarioId(items[0], armarios, types);
    const other = armarios.find(a => a.id !== firstArmId) || armarios[0];
    setTransferModal({
      open: true,
      items,
      targetId: other?.id || '',
      reason: '',
      saving: false
    });
  };

  const confirmTransfer = async () => {
    if (!transferModal.targetId) return;
    if (!armariosPersisted) {
      alert('Para salvar transferências no banco, execute o script sql_armarios_dinamicos.sql no Supabase SQL Editor.');
      return;
    }
    setTransferModal(prev => ({ ...prev, saving: true }));
    try {
      const ids = transferModal.items.map(i => i.id);
      const targetName = armarioById[transferModal.targetId]?.name || transferModal.targetId;
      await api.transferProcessArmario(ids, transferModal.targetId, targetName, user, transferModal.reason);
      setArm(prev => prev.map(p => ids.includes(p.id) ? { ...p, armario_id: transferModal.targetId } : p));
      setSelectedIds(prev => prev.filter(id => !ids.includes(id)));
      setTransferModal({ open: false, items: [], targetId: '', reason: '', saving: false });
    } catch (e) {
      alert('Erro ao transferir processo(s): ' + e.message);
      setTransferModal(prev => ({ ...prev, saving: false }));
    }
  };

  const openManageModal = () => {
    setManageModal({
      open: true,
      drafts: armarios.map(a => ({ ...a })),
      newName: '',
      newDesc: '',
      newColor: '#534AB7',
      saving: false
    });
  };

  const handleSaveArmarios = async () => {
    if (!armariosPersisted) {
      alert('Para renomear ou criar armários no banco, execute o script sql_armarios_dinamicos.sql no Supabase SQL Editor.');
      return;
    }
    setManageModal(prev => ({ ...prev, saving: true }));
    try {
      for (const d of manageModal.drafts) {
        const orig = armarioById[d.id];
        if (!orig || orig.name !== d.name || orig.description !== d.description || orig.color !== d.color) {
          await api.saveArmario(d, user);
        }
      }
      if (manageModal.newName.trim()) {
        await api.saveArmario({
          name: manageModal.newName.trim(),
          description: manageModal.newDesc.trim(),
          color: manageModal.newColor || '#534AB7',
          sort_order: manageModal.drafts.length + 1
        }, user);
      }
      const armRes = await api.getArmarios();
      setArmarios(armRes.data || DEFAULT_ARMARIOS);
      setManageModal({ open: false, drafts: [], newName: '', newDesc: '', newColor: '#534AB7', saving: false });
    } catch (e) {
      alert('Erro ao salvar armários: ' + e.message);
      setManageModal(prev => ({ ...prev, saving: false }));
    }
  };

  const staleCountInTab = useMemo(
    () => baseListForTab.filter(p => isStaleInArmario(p).isStale).length,
    [baseListForTab]
  );

  return (
    <>
      <div className="alert alert-info no-print fca gap10" style={{marginBottom: '13px', justifyContent: 'space-between', flexWrap: 'wrap'}}>
        <div>
          Processos recebidos no setor aguardando analista.
          {isAnalyst && <span> Clique em <strong>Assumir</strong> para iniciar sua análise.</span>}
        </div>
        {canManageArmarios && (
          <button className="btn btn-outline btn-sm" onClick={openManageModal} style={{background: '#fff'}}>
            ⚙️ Renomear / Gerenciar Armários
          </button>
        )}
      </div>

      {!armariosPersisted && canManageArmarios && (
        <div className="alert alert-warn no-print" style={{marginBottom: '13px', fontSize: '12px'}}>
          <strong>Modo visualização ativo:</strong> os armários já estão separados automaticamente, mas para habilitar a renomeação e transferência permanente execute <code>sql_armarios_dinamicos.sql</code> no Supabase SQL Editor.
        </div>
      )}

      {canManageArmarios && discrepancies.length > 0 && (
        <div className="card no-print" style={{marginBottom: '13px', borderLeft: '4px solid var(--amber)', padding: '12px 14px'}}>
          <div className="fca" style={{justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px'}}>
            <div style={{fontSize: '13px'}}>
              <strong>Auditoria de Contagem:</strong> há <strong>{discrepancies.length}</strong> processo(s) com status <em>Recebido no Setor</em> que mantiveram analista atribuído (por isso não aparecem na fila livre do armário).
            </div>
            <button className="btn btn-outline btn-sm" onClick={() => setShowDiscrepancies(v => !v)}>
              {showDiscrepancies ? 'Ocultar lista' : 'Ver processos'}
            </button>
          </div>
          {showDiscrepancies && (
            <div style={{marginTop: '10px', maxHeight: '180px', overflowY: 'auto', borderTop: '.5px solid var(--border)', paddingTop: '8px'}}>
              {discrepancies.map(d => (
                <div key={d.id} className="fca gap10" style={{fontSize: '12px', padding: '4px 0', borderBottom: '.5px solid var(--border)'}}>
                  <span className="mono" style={{fontWeight: 600}}>{d.protocol}</span>
                  <span style={{flex: 1}}>{d.requester} — <em>{d.type}</em></span>
                  <span style={{color: 'var(--text3)'}}>Analista: {d.analyst_name || '—'}</span>
                  <button className="btn btn-outline btn-sm" onClick={() => navigate(`/proc/${d.id}`)}>Abrir</button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ABAS DINÂMICAS DOS ARMÁRIOS */}
      <div className="no-print" style={{display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '14px'}}>
        {armarios.map(a => {
          const count = grouped.counts[a.id] || 0;
          const isActive = activeTab === a.id;
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => handleTabChange(a.id)}
              className={`btn ${isActive ? 'btn-primary' : 'btn-outline'}`}
              style={{
                borderColor: isActive ? a.color : undefined,
                background: isActive ? a.color : '#fff',
                color: isActive ? '#fff' : 'var(--text1)',
                fontWeight: isActive ? 600 : 500,
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <span>📦 {a.name}</span>
              <span
                style={{
                  background: isActive ? 'rgba(255,255,255,0.22)' : 'var(--bg2, #f1f5f9)',
                  color: isActive ? '#fff' : 'var(--text1)',
                  padding: '2px 8px',
                  borderRadius: '999px',
                  fontSize: '12px',
                  fontWeight: 700
                }}
              >
                {count}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => handleTabChange('TODOS')}
          className={`btn ${activeTab === 'TODOS' ? 'btn-primary' : 'btn-outline'}`}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <span>Todos</span>
          <span
            style={{
              background: activeTab === 'TODOS' ? 'rgba(255,255,255,0.22)' : 'var(--bg2, #f1f5f9)',
              padding: '2px 8px',
              borderRadius: '999px',
              fontSize: '12px',
              fontWeight: 700
            }}
          >
            {grouped.total}
          </span>
        </button>
      </div>

      {activeArmarioObj?.description && (
        <div className="no-print" style={{fontSize: '12px', color: 'var(--text3)', marginBottom: '12px', paddingLeft: '2px'}}>
          {activeArmarioObj.description}
        </div>
      )}

      <div className="card no-print" style={{marginBottom: '16px'}}>
        <div className="fca gap10" style={{flexWrap: 'wrap'}}>
          <div className="fg" style={{flex: 1, minWidth: '140px'}}>
            <label>Recebido De</label>
            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
          </div>
          <div className="fg" style={{flex: 1, minWidth: '140px'}}>
            <label>Recebido Até</label>
            <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} />
          </div>
          <div className="fg" style={{flex: 1, minWidth: '140px'}}>
             <label>Tipo de Processo</label>
             <select 
               value={typeFilter} 
               onChange={e => setTypeFilter(e.target.value)}
               style={{height: '40px', fontSize: '13px', width: '100%'}}
             >
               <option value="">Todos os tipos</option>
               <option value="Comercial">Comercial (Todos)</option>
               {types.map(t => <option key={t.id} value={t.name}>{t.name}</option>)}
             </select>
          </div>
          <div className="fg" style={{flex: 2, minWidth: '200px'}}>
             <label>Pesquisar</label>
             <input 
              type="text" 
              placeholder="🔍 Protocolo ou requerente..." 
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{height: '40px'}}
            />
          </div>
          <div className="fca gap6" style={{alignSelf: 'flex-end'}}>
            <button className="btn btn-outline" onClick={handleSearch} disabled={loading} style={{height: '40px', padding: '0 15px'}}>
              {loading ? '...' : 'Pesquisar'}
            </button>
            <button className="btn btn-primary" onClick={handlePrint} disabled={loading || filteredArm.length === 0} style={{height: '40px', padding: '0 15px'}}>
              Gerar Relatório
            </button>
          </div>
        </div>
        <div className="fca gap8" style={{marginTop: '12px', flexWrap: 'wrap'}}>
          <button className="btn btn-outline btn-sm" onClick={() => setPeriodDates('hoje')}>Hoje</button>
          <button className="btn btn-outline btn-sm" onClick={() => setPeriodDates('semana')}>Semana</button>
          <button className="btn btn-outline btn-sm" onClick={() => setPeriodDates('mes')}>Este Mês</button>
          <label className="fca gap6 clickable" style={{fontSize: '12px', color: 'var(--text2)', marginLeft: '6px', cursor: 'pointer'}}>
            <input
              type="checkbox"
              checked={onlyStale}
              onChange={e => setOnlyStale(e.target.checked)}
              style={{width: '15px', height: '15px'}}
            />
            Apenas parados &gt;30 dias ({staleCountInTab})
          </label>
          {(startDate || endDate || search || typeFilter || onlyStale) && (
            <button className="btn btn-ghost btn-sm" style={{color: 'var(--red)', marginLeft: 'auto'}} onClick={() => { 
              setStartDate(''); setEndDate(''); setSearch(''); setTypeFilter(''); setOnlyStale(false);
              setHasSearched(false);
              setSelectedIds([]);
              loadData('', '');
            }}>
              Limpar Tudo
            </button>
          )}
        </div>
      </div>

      {hasSearched && filteredArm.length > 0 && (
        <div className="fca gap12 no-print" style={{marginBottom: '12px', padding: '0 4px', flexWrap: 'wrap'}}>
          <label className="fca gap8 clickable" style={{fontSize: '13px', color: 'var(--text2)', cursor: 'pointer', flexShrink: 0}}>
            <input 
              type="checkbox" 
              checked={selectedIds.length === filteredArm.length && filteredArm.length > 0} 
              onChange={toggleSelectAll} 
              style={{width: '18px', height: '18px', cursor: 'pointer'}}
            />
            Selecionar Todos ({filteredArm.length})
          </label>
          
          <div className="mla fca gap8" style={{flexWrap: 'wrap'}}>
            {selectedIds.length > 0 && armarios.length > 1 && (
              <button className="btn btn-outline btn-sm" onClick={() => openTransferModal(selectedProcesses)}>
                ⇄ Transferir Selecionados ({selectedIds.length})
              </button>
            )}
            {selectedIds.length > 0 && (
              <button className="btn btn-success btn-sm" onClick={handleWaSend} style={{background: '#25D366', border: 'none', gap: '6px'}}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/><path d="M12 0C5.373 0 0 5.373 0 12c0 2.122.558 4.112 1.532 5.836L.044 23.956l6.292-1.648A11.945 11.945 0 0 0 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-1.894 0-3.662-.523-5.17-1.432l-.37-.221-3.735.979.995-3.638-.242-.374A9.96 9.96 0 0 1 2 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z"/></svg>
                WhatsApp ({selectedIds.length})
              </button>
            )}
          </div>
        </div>
      )}

      {loading ? (
        <div className="card no-print"><div className="empty">Carregando armário...</div></div>
      ) : arm.length === 0 ? (
        <div className="card no-print"><div className="empty">Nenhum processo no armário no momento.</div></div>
      ) : filteredArm.length === 0 ? (
        <div className="card no-print"><div className="empty">Nenhum resultado para os filtros selecionados neste armário.</div></div>
      ) : (
        <div className="no-print">
          {filteredArm.map(p => {
            const staleInfo = isStaleInArmario(p);
            const procArmId = resolveProcessArmarioId(p, armarios, types);
            const procArmObj = armarioById[procArmId];
            return (
              <div key={p.id} className="arm-item">
                <div className="fca" style={{paddingRight: '4px'}}>
                  <input 
                    type="checkbox" 
                    checked={selectedIds.includes(p.id)} 
                    onChange={() => toggleSelect(p.id)} 
                    style={{width: '18px', height: '18px', cursor: 'pointer'}}
                  />
                </div>
                <div style={{flex: 1, minWidth: 0}}>
                  <div className="fca gap8" style={{marginBottom: '4px', flexWrap: 'wrap'}}>
                    <span className="mono" style={{fontSize: '14px', fontWeight: 500}}>{p.protocol}</span>
                    <Badge statusId={p.current_status} />
                    {activeTab === 'TODOS' && procArmObj && (
                      <span className="badge" style={{background: `${procArmObj.color}18`, color: procArmObj.color, border: `1px solid ${procArmObj.color}44`}}>
                        {procArmObj.name}
                      </span>
                    )}
                    {p.armario_id && (
                      <span className="badge b-blue" title="Movido manualmente para este armário">Transferido</span>
                    )}
                    {staleInfo.isStale && (
                      <span className="badge b-red" title="Processo parado há mais de 30 dias no armário">
                        ⚠ Parado há {staleInfo.days}d
                      </span>
                    )}
                  </div>
                  <div style={{fontSize: '13px', fontWeight: 500}}>{p.requester}</div>
                  <div style={{fontSize: '12px', color: 'var(--text3)'}}>{p.type}</div>
                  <div style={{fontSize: '11px', color: 'var(--text3)', marginTop: '3px'}}>
                    Entrada: {new Date(p.created_at).toLocaleDateString('pt-BR')} · Recebido: {new Date(p.updated_at).toLocaleDateString('pt-BR')}
                  </div>
                </div>
                <div className="fca gap6" style={{flexShrink: 0, flexWrap: 'wrap'}}>
                  {armarios.length > 1 && (
                    <button className="btn btn-outline btn-sm" onClick={() => openTransferModal([p])} title="Transferir para outro armário">
                      ⇄ Transferir
                    </button>
                  )}
                  <button className="btn btn-outline btn-sm" onClick={() => navigate(`/proc/${p.id}`)}>Ver</button>
                  {isAnalyst && <button className="btn btn-amber btn-sm" onClick={() => handleAssumir(p.id)}>Assumir</button>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL DE TRANSFERÊNCIA ENTRE ARMÁRIOS */}
      {transferModal.open && (
        <Modal
          title={`Transferir ${transferModal.items.length} processo(s) de Armário`}
          onClose={() => setTransferModal({ open: false, items: [], targetId: '', reason: '', saving: false })}
          footer={
            <>
              <button
                className="btn btn-outline"
                onClick={() => setTransferModal({ open: false, items: [], targetId: '', reason: '', saving: false })}
                disabled={transferModal.saving}
              >
                Cancelar
              </button>
              <button className="btn btn-primary" onClick={confirmTransfer} disabled={transferModal.saving || !transferModal.targetId}>
                {transferModal.saving ? 'Transferindo...' : 'Confirmar Transferência'}
              </button>
            </>
          }
        >
          <div style={{fontSize: '13px', marginBottom: '12px', color: 'var(--text2)'}}>
            {transferModal.items.length === 1
              ? <>Protocolo <strong>{transferModal.items[0].protocol}</strong> ({transferModal.items[0].type})</>
              : <>Serão transferidos <strong>{transferModal.items.length}</strong> processos selecionados.</>}
          </div>
          <div className="fg" style={{marginBottom: '12px'}}>
            <label>Armário de Destino</label>
            <select
              value={transferModal.targetId}
              onChange={e => setTransferModal(prev => ({ ...prev, targetId: e.target.value }))}
            >
              {armarios.map(a => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
          <div className="fg">
            <label>Motivo / Observação (opcional)</label>
            <input
              type="text"
              placeholder="Ex: Projeto cadastrado sem a tag Comercial..."
              value={transferModal.reason}
              onChange={e => setTransferModal(prev => ({ ...prev, reason: e.target.value }))}
            />
          </div>
        </Modal>
      )}

      {/* MODAL DE RENOMEAR / GERENCIAR ARMÁRIOS */}
      {manageModal.open && (
        <Modal
          title="Renomear e Gerenciar Armários"
          onClose={() => setManageModal({ open: false, drafts: [], newName: '', newDesc: '', newColor: '#534AB7', saving: false })}
          footer={
            <>
              <button
                className="btn btn-outline"
                onClick={() => setManageModal({ open: false, drafts: [], newName: '', newDesc: '', newColor: '#534AB7', saving: false })}
                disabled={manageModal.saving}
              >
                Cancelar
              </button>
              <button className="btn btn-primary" onClick={handleSaveArmarios} disabled={manageModal.saving}>
                {manageModal.saving ? 'Salvando...' : 'Salvar Alterações'}
              </button>
            </>
          }
        >
          <div style={{display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '60vh', overflowY: 'auto'}}>
            {manageModal.drafts.map((d, idx) => (
              <div key={d.id} style={{border: '1px solid var(--border)', borderRadius: '8px', padding: '10px'}}>
                <div className="fca gap8" style={{marginBottom: '8px'}}>
                  <div className="fg" style={{flex: 1}}>
                    <label>Nome do Armário #{idx + 1}</label>
                    <input
                      type="text"
                      value={d.name}
                      onChange={e => setManageModal(prev => ({
                        ...prev,
                        drafts: prev.drafts.map(item => item.id === d.id ? { ...item, name: e.target.value } : item)
                      }))}
                    />
                  </div>
                  <div className="fg" style={{width: '70px'}}>
                    <label>Cor</label>
                    <input
                      type="color"
                      value={d.color || '#185FA5'}
                      onChange={e => setManageModal(prev => ({
                        ...prev,
                        drafts: prev.drafts.map(item => item.id === d.id ? { ...item, color: e.target.value } : item)
                      }))}
                      style={{height: '38px', padding: '2px'}}
                    />
                  </div>
                </div>
                <div className="fg">
                  <label>Descrição</label>
                  <input
                    type="text"
                    value={d.description || ''}
                    onChange={e => setManageModal(prev => ({
                      ...prev,
                      drafts: prev.drafts.map(item => item.id === d.id ? { ...item, description: e.target.value } : item)
                    }))}
                  />
                </div>
              </div>
            ))}

            <div style={{border: '1px dashed var(--border)', borderRadius: '8px', padding: '10px', background: 'var(--bg2, #f8fafc)'}}>
              <div style={{fontSize: '12px', fontWeight: 600, marginBottom: '8px'}}>+ Criar Novo Armário (opcional)</div>
              <div className="fca gap8" style={{marginBottom: '8px'}}>
                <div className="fg" style={{flex: 1}}>
                  <label>Nome do novo armário</label>
                  <input
                    type="text"
                    placeholder="Ex: Armário Topografia / Loteamentos"
                    value={manageModal.newName}
                    onChange={e => setManageModal(prev => ({ ...prev, newName: e.target.value }))}
                  />
                </div>
                <div className="fg" style={{width: '70px'}}>
                  <label>Cor</label>
                  <input
                    type="color"
                    value={manageModal.newColor}
                    onChange={e => setManageModal(prev => ({ ...prev, newColor: e.target.value }))}
                    style={{height: '38px', padding: '2px'}}
                  />
                </div>
              </div>
              <div className="fg">
                <label>Descrição</label>
                <input
                  type="text"
                  placeholder="Tipos ou finalidade deste armário..."
                  value={manageModal.newDesc}
                  onChange={e => setManageModal(prev => ({ ...prev, newDesc: e.target.value }))}
                />
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* ÁREA DE IMPRESSÃO - RELATÓRIO */}
      {selectedProcesses.length > 0 && (
        <div className="print-only" style={{display: 'none', marginBottom: '20px'}}>
          <div style={{textAlign: 'center', marginBottom: '20px'}}>
            <h2 style={{margin: 0}}>
              SisGestão - {activeArmarioObj ? activeArmarioObj.name : 'Relatório de Processos no Armário'}
            </h2>
            <p style={{color: '#555', margin: '4px 0'}}>
              Filtros aplicados: {typeFilter === 'Comercial' ? 'Tipo: Comercial (Todos)' : typeFilter ? `Tipo: ${typeFilter}` : 'Todos os tipos'}
              {startDate || endDate ? ` | Período: ${startDate ? startDate.split('-').reverse().join('/') : 'Início'} a ${endDate ? endDate.split('-').reverse().join('/') : 'Hoje'}` : ''}
              {search ? ` | Busca: "${search}"` : ''}
            </p>
            <div style={{fontSize: '11px', color: '#777', marginTop: '4px'}}>
              Gerado em: {new Date().toLocaleString('pt-BR')} | Total Selecionado: {selectedProcesses.length} processo(s)
            </div>
            <hr style={{border: 0, borderBottom: '1px solid #ccc', margin: '15px 0'}} />
          </div>
          
          <table className="rt" style={{width: '100%', borderCollapse: 'collapse'}}>
            <thead>
              <tr style={{background: '#f9f9f9', borderBottom: '1px solid #ccc'}}>
                <th style={{padding: '8px', textAlign: 'left'}}>Protocolo</th>
                <th style={{padding: '8px', textAlign: 'left'}}>Requerente</th>
                <th style={{padding: '8px', textAlign: 'left'}}>Tipo</th>
                <th style={{padding: '8px', textAlign: 'center'}}>Data Recebido</th>
              </tr>
            </thead>
            <tbody>
              {selectedProcesses.map(p => (
                <tr key={p.id} style={{borderBottom: '1px solid #eee'}}>
                  <td style={{padding: '8px', fontFamily: 'monospace'}}>{p.protocol}</td>
                  <td style={{padding: '8px'}}>{p.requester}</td>
                  <td style={{padding: '8px'}}>{p.type}</td>
                  <td style={{padding: '8px', textAlign: 'center'}}>
                    {new Date(p.updated_at).toLocaleDateString('pt-BR')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
