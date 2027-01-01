// 游戏负责提供事件时间。会话只根据事件推进，不读取系统时间或消耗选题随机数。
const LiteracySession = (() => {
  let serial = 0;
  const views = Object.freeze({starGuard:4, eggGuard:2});
  /** @typedef {{type:'choose',optionId:string}|{type:'timeout',at:number}} Submission */
  /** @param {{gameId:string, view?:number, reserve:Function, strict?:boolean}} config */
  function open({gameId,view=views[gameId],reserve,strict=false}) {
    if (!Object.hasOwn(views,gameId) || views[gameId]!==view) throw Error('游戏与选项数不匹配');
    let active=null, closed=false;
    function invalid(reason) {
      if (strict) throw Error(reason);
      return {ignored:true,reason};
    }
    function next() {
      if (closed || active) return invalid('会话已关闭或上题尚未结束');
      const ticket=reserve(view);
      if (!ticket) return null;
      const id=gameId+'-'+ ++serial;
      active={id,ticket,visible:false,first:null};
      return {...ticket.card,attemptId:id};
    }
    function shown(id) {
      if (active?.id!==id || !active) return invalid('无效题次');
      if (active.visible) return {ignored:true};
      active.visible=true;
      active.ticket.shown();
      return {shown:true};
    }
    function first(hit) {
      if (active.first!==null) return;
      active.first=hit;
      active.ticket.first(hit);
    }
    function hint(id) {
      if (!active?.visible || active.id!==id) return invalid('尚未展示或题次已结束');
      first(false);
      return {done:false,independent:false,hint:active.ticket.card.hint};
    }
    function finish(end) {
      const {ticket,first}=active;
      active=null;
      ticket.end(end);
      return {done:true,end,correct:end==='independent'||end==='corrected',
        independent:first===true,feedback:ticket.card.feedback};
    }
    /** @param {string} id @param {Submission} event */
    function submit(id,event) {
      if (!active?.visible || active.id!==id) return invalid('尚未展示或题次已结束');
      if (event?.type==='timeout') {
        if (!Number.isFinite(event.at) || event.at<0) return invalid('超时缺少有效事件时间');
        first(false);
        return finish('timeout');
      }
      if (event?.type!=='choose' || !active.ticket.card.options.some(o=>o.optionId===event.optionId))
        return invalid('无效选项');
      if (!active.ticket.correct(event.optionId)) return {...hint(id),correct:false};
      first(true);
      return finish(active.first?'independent':'corrected');
    }
    function cancel(id) {
      if (!active || active.id!==id) return invalid('无效题次');
      const old=active;
      active=null;
      if (old.first===null) old.ticket.release(old.visible);
      else old.ticket.end('unfinished');
      return {done:true,cancelled:true};
    }
    function explain(id) {
      if (!active?.visible || active.id!==id || active.first!==false) return invalid('尚未求助或题次已结束');
      return finish('explained');
    }
    function close() {
      if (active) cancel(active.id);
      closed=true;
    }
    return {next,shown,hint,submit,explain,cancel,close};
  }
  return {open,views};
})();
