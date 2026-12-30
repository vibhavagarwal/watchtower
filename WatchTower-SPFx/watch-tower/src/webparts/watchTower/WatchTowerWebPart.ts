import { layout } from './layout';

interface DirectoryEntry {
  Title: string;
  Kind: string;
  Label: string;
  PMLead: string;
  EngLead: string;
  PMOLead: string;
}

interface Card {
  owner: string;
  ws: string;
  id: string;
  name: string;
  description: string;
  start: string;
  end: string;
  status: string;
  approved: boolean;
  approvalMonth: string;
}

import { BaseClientSideWebPart } from '@microsoft/sp-webpart-base';
import { SPHttpClient } from '@microsoft/sp-http';
import { currentDecision, Decision } from './decision';

interface Initiative {
  Id: number;
  Title: string;
  RoadmapDetails: string;
  Scope: string;
  StartDay: string;
  EndDay: string;
  Progress: string;
  TentativeMonth: string;
  MonthKey: string;
  '@odata.etag': string;
}

const initiatives = 'WTInitiatives';
const approvals = 'WTApprovals';
const unlocks = 'WTUnlocks';

export default class WatchTowerWebPart extends BaseClientSideWebPart<object> {
  private endpoint(list: string): string {
    return this.context.pageContext.web.absoluteUrl + "/_api/web/lists/getbytitle('" + list + "')";
  }

  private async read<T>(list: string, fields: string): Promise<T[]> {
    const response = await this.context.spHttpClient.get(
      this.endpoint(list) + '/items?$top=5000&$select=Id,Title,' + fields, SPHttpClient.configurations.v1);
    if (!response.ok) throw new Error(list + ' read failed (' + response.status + ')');
    const data = await response.json();
    if (data['@odata.nextLink'] || data['odata.nextLink']) throw new Error('Pilot list limit reached');
    return data.value;
  }

  private async rights(list: string): Promise<number> {
    const response = await this.context.spHttpClient.get(this.endpoint(list) + '/EffectiveBasePermissions', SPHttpClient.configurations.v1);
    if (!response.ok) throw new Error('Cannot check permissions for ' + list);
    const permissions = await response.json();
    return Number(permissions.Low);
  }

  private async write(list: string, values: object, row?: Initiative): Promise<void> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json;odata.metadata=none' };
    if (row) {
      if (!row['@odata.etag']) throw new Error('Missing version. Refresh before editing.');
      headers['IF-MATCH'] = row['@odata.etag'];
      headers['X-HTTP-Method'] = 'MERGE';
    }
    const result = await this.context.spHttpClient.post(this.endpoint(list) + '/items' + (row ? '(' + row.Id + ')' : ''),
      SPHttpClient.configurations.v1, { headers, body: JSON.stringify(values) });
    if (!result.ok) throw new Error(result.status === 412 ? 'Someone edited this initiative. Refresh and review their changes.' :
      'Save failed (' + result.status + '). Refresh and check permissions or duplicate decisions.');
  }


  private detach?: () => void;

  protected onDispose(): void {
    this.detach?.();
  }

  public async render(): Promise<void> {
    this.detach?.();
    const root = this.domElement;
    root.innerHTML = '<button type="button">Refresh</button> <span role="status">Loading Watch Tower…</span>';
    const message = root.querySelector('span')!;
    root.querySelector('button')!.onclick = () => { this.render().catch(console.error); };
    try {
      const [rows, decisions, resets, access, approvalRights, unlockRights, directory] = await Promise.all([
        this.read<Initiative>(initiatives, 'Scope,StartDay,EndDay,Progress,TentativeMonth,MonthKey,RoadmapDetails'),
        this.read<Decision>(approvals, 'DecisionMonth'), this.read<Decision>(unlocks, 'DecisionMonth'),
        this.rights(initiatives), this.rights(approvals), this.rights(unlocks),
        this.read<DirectoryEntry>('WTDirectory','Kind,Label,PMLead,EngLead,PMOLead')
      ]);
      if (!root.contains(message)) return;
      const edit = (access & 6) === 6;
      const approve = edit && (approvalRights & 2) !== 0;
      const unlock = edit && (unlockRights & 2) !== 0;
      const me = (this.context.pageContext.user.email || this.context.pageContext.user.loginName.split('|').pop() || '').trim().toLowerCase();
      if (!me) throw new Error('Sign in to SharePoint to load your profile.');
      const brands = directory.filter(d => d.Kind === 'Brand').map((d,index) => {
        const slot = String.fromCharCode(97 + index % 6);
        return {id:d.Title, name:d.Label,color:'var(--brand-' + slot + ')',hex:['#6E56CF','#2A9D8F','#C2547B','#4C6FA5','#B8862F','#6C8A54'][index % 6]};
      });
      const owners = directory.filter(d => d.Kind === 'Owner').map(d => d.Title.trim().toLowerCase());
      const streams = directory.filter(d => d.Kind === 'Stream').map(d => ({
        id:d.Title, name:d.Label, pmLead:d.PMLead || '', engLead:d.EngLead || '', pmo:d.PMOLead || ''
      }));
      if (!owners.length || !streams.length || !brands.length ||
          new Set(streams.map(w => w.id)).size !== streams.length || streams.some(w => w.id === 'unassigned') ||
          new Set(brands.map(b => b.id)).size !== brands.length ||
          brands.some(b => !/^[a-z0-9_-]+$/i.test(b.id) || b.id === 'ALL' || !b.name) || owners.some(o => !/^[a-z0-9._+-]+@[a-z0-9.-]+$/i.test(o)) ||
          streams.some(w => !/^[a-z0-9_-]+$/i.test(w.id) || !w.name)) throw new Error('Check WTDirectory owner emails, work streams and brands.');
      const now = new Date();
      const thisMonth = now.getFullYear() + '-' + ('0' + (now.getMonth()+1)).slice(-2);
      const records = new Map<string, Initiative>();
      const items = rows.map(row => {
        const details = JSON.parse(row.RoadmapDetails || '{}');
        if (details.owner && details.owner.indexOf('@') >= 0) details.owner = details.owner.toLowerCase();
        if (Array.isArray(details.brands)) details.brands = details.brands.filter((key: string) => key === 'ALL' || brands.some(b => b.id === key));
        const id = details.id || 'sp' + row.Id;
        if (!/^[a-z0-9_-]+$/i.test(id) || records.has(id)) throw new Error('Invalid or duplicate initiative key');
        records.set(id, row);
        const state = currentDecision(row.Id, row.TentativeMonth || thisMonth, decisions, resets);
        return { brands:[], owner:'', priority:'Medium', deps:[], jira:'', valueDriver:'',
          ...details, ws:streams.some(w => w.id === details.ws) ? details.ws : 'unassigned', id, name:row.Title, description:row.Scope || '', start:row.StartDay || '', end:row.EndDay || '',
          status:row.Progress || 'Discovery', approved:state.approved,
          approvalMonth: !state.approved && row.MonthKey === state.key ? row.TentativeMonth : state.month };
      });
      if (items.some(i => i.ws === 'unassigned')) streams.push({id:'unassigned',name:'Unassigned',pmLead:'',engLead:'',pmo:''});
      const role = !edit ? 'stakeholder' : approve ? 'pmo' : unlock ? 'admin' : 'pm';
      const frame = document.createElement('iframe');
      frame.title = 'Watch Tower';
      frame.style.cssText = 'width:100%;height:85vh;min-height:560px;border:0;display:block';
      frame.sandbox.add('allow-scripts','allow-downloads','allow-modals','allow-popups');
      const preferenceKey = 'watchTower:' + this.context.pageContext.web.absoluteUrl + ':' + me;
      let preferences: Record<string,string> = {};
      try { preferences = JSON.parse(localStorage.getItem(preferenceKey) || '{}'); } catch { preferences = {}; }
      const payload = JSON.stringify({items,brands,role,unlock,owners,streams,me,preferences}).replace(/</g,'\\u003c');
      frame.srcdoc = layout.replace('__PILOT__', () => payload);
      root.appendChild(frame);
      message.textContent = 'Refresh to see team edits';
      const save = async (card: Card): Promise<void> => {
        if (!edit || !/^[a-z0-9_-]+$/i.test(card.id)) throw new Error('Invalid edit');
        const row = records.get(card.id);
        const decision = currentDecision(row?.Id || 0, row?.TentativeMonth || '', decisions, resets);
        if (row) {
          const nextList = decision.approved ? unlocks : approvals;
          const history = await this.read<Decision>(nextList,'DecisionMonth');
          if (history.some(d => d.Title === decision.key)) throw new Error('Approval history changed. Refresh first.');
        }
        const changed = decision.approved !== card.approved;
        if (changed && (!row || (card.approved ? !approve : !unlock))) throw new Error('Permission denied');
        if (['Discovery','Not Started','In Progress','Blocked','Complete','Deferred','Cancelled'].indexOf(card.status) < 0) throw new Error('Unknown work status.');
        const validDay = (day: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(day) &&
          Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0,10) === day;
        const required = ['Deferred','Cancelled'].indexOf(card.status) === -1 &&
          (card.approved || ['In Progress','Blocked','Complete'].indexOf(card.status) >= 0);
        if (!validDay(card.start) || (required && !card.end) || (card.end && (!validDay(card.end) || card.end < card.start)) ||
            !/^\d{4}-(0[1-9]|1[0-2])$/.test(card.approvalMonth)) throw new Error('Check dates and approval month.');
        if (changed && row) {
          const latest = await this.read<Initiative>(initiatives,'StartDay,EndDay,Progress');
          const active = latest.find(r => r.Id === row.Id);
          if (!active || !row['@odata.etag'] || active['@odata.etag'] !== row['@odata.etag']) throw new Error('Initiative changed. Refresh before deciding.');
          if (row.StartDay !== card.start || (row.EndDay || '') !== card.end) throw new Error('Save dates before approval.');
          const list = card.approved ? approvals : unlocks;
          await this.write(list, {Title:decision.key,DecisionMonth:card.approvalMonth});
          const events = await this.read<Decision>(list,'DecisionMonth');
          const target = card.approved ? decisions : resets;
          target.splice(0,target.length,...events);
          const confirmed = currentDecision(row.Id,row.TentativeMonth,decisions,resets);
          if (confirmed.approved !== card.approved || confirmed.month !== card.approvalMonth) throw new Error('Check decision history.');
          return;
        }
        if (!card.owner || !card.ws || card.ws === 'unassigned') throw new Error('Choose an owner and work stream.');
        const values = { Title:card.name, Scope:card.description, StartDay:card.start, EndDay:card.end,
          Progress:card.status, RoadmapDetails:JSON.stringify(card) };
        await this.write(initiatives, decision.approved ? values : {...values,TentativeMonth:card.approvalMonth,MonthKey:row ? decision.key : null}, row);
        const fresh = await this.read<Initiative>(initiatives,'Scope,StartDay,EndDay,Progress,TentativeMonth,MonthKey,RoadmapDetails');
        const saved = fresh.find(r => row ? r.Id === row.Id : r.RoadmapDetails === values.RoadmapDetails);
        if (!saved || saved.RoadmapDetails !== values.RoadmapDetails) throw new Error('Refresh to review team edits');
        records.set(card.id,saved);

      };
      let queue = Promise.resolve();
      const refresh = root.querySelector("button")!;
      const receive = (event: MessageEvent): void => {
        if (event.source !== frame.contentWindow) return;
        if (event.data?.kind === 'watch-pref' && ['watchTowerPilotProfile','watchTowerPilotTheme'].indexOf(event.data.key) >= 0) {
          preferences[event.data.key] = event.data.value;
          try { localStorage.setItem(preferenceKey,JSON.stringify(preferences)); } catch { message.textContent = 'Preferences available for this session only'; }
          return;
        }
        if (event.data?.kind !== 'watch-save') return;
        refresh.disabled = true;
        message.textContent = 'Saving…';
        queue = queue.then(async () => {
          await save(event.data.item);
          message.textContent = 'Saved to SharePoint';
          frame.contentWindow?.postMessage({kind:'watch-status',message:message.textContent},'*');
        });
        queue = queue.catch((error: Error) => {
          message.textContent = 'Save unconfirmed. Check the list before retrying. ' + error.message;
          frame.contentWindow?.postMessage({kind:'watch-status',failed:true,message:message.textContent},'*');
        }).then(() => { refresh.disabled = false; });
      };
      window.addEventListener('message',receive);
      this.detach = () => window.removeEventListener('message',receive);
    } catch (error) {
      message.textContent = String(error);
    }
  }
}
