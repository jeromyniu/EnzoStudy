// 策略不接触 DOM、存储、计时器或游戏随机源。去重与候选约束先于策略。
const LiteracyPolicy = (() => {
  const base = {
    challengeAt:4, demoteErrors:3, challengePass:2, challengeGap:2,
    reviewEvery:3, reverseEvery:3
  };
  const limits = {challengeAt:5, demoteErrors:5, challengePass:3, challengeGap:20, reviewEvery:100, reverseEvery:100};
  const definitions = {default:base,reviewFocus:{extends:'default',reviewEvery:2}};
  const hooks = ['plan','rank','update'];
  /**
   * @typedef {{skill:string,level:number,privateState:object}} Context
   * @typedef {{plan?:(ctx:Context)=>object,rank?:(ctx:Context, ids:string[])=>string[],
   *   update?:(state:object, event:object)=>object}} Hooks
   */
  function resolve(id='default',custom={},strict=false) {
    const seen = new Set();
    function expand(name) {
      if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(name) || seen.has(name)) throw Error('无效策略或循环继承 '+name);
      seen.add(name);
      const source = Object.hasOwn(definitions,name) ? definitions[name] :
        Object.hasOwn(custom,name) ? custom[name] : null;
      if (!source) throw Error('未知策略 '+name);
      const values = name==='default' ? {} : expand(source.extends || 'default');
      for (const [k,v] of Object.entries(source)) {
        if (k==='extends') continue;
        if (hooks.includes(k) ? typeof v!=='function' :
          !Object.hasOwn(limits,k) || !Number.isInteger(v) || v<1 || v>limits[k])
          throw Error('无效策略参数 '+k);
        values[k]=v;
      }
      return values;
    }
    const config = expand(id);
    const clone = v => JSON.parse(JSON.stringify(v));
    function run(fn,fallback) {
      try {return fn();} catch (error) {
        if (strict) throw error;
        console.warn('识字策略回退',id,error.message);
        return fallback;
      }
    }
    return {
      id,
      plan(ctx) {
        const defaults = Object.fromEntries(Object.keys(base).map(k=>[k,config[k]]));
        if (!config.plan) return defaults;
        return run(()=>{
          const overrides=config.plan(clone(ctx));
          for (const [k,v] of Object.entries(overrides))
            if (!Object.hasOwn(limits,k) || !Number.isInteger(v) || v<1 || v>limits[k]) throw Error('策略越界 '+k);
          return {...defaults,...overrides};
        },defaults);
      },
      rank(ctx,ids) {
        if (!config.rank) return ids;
        return run(()=>{
          const result=config.rank(clone(ctx),ids.slice());
          if (!Array.isArray(result) || result.length!==ids.length ||
              new Set(result).size!==ids.length || result.some(x=>!ids.includes(x))) throw Error('非法候选排序');
          return result;
        },ids);
      },
      update(state,event) {
        if (!config.update) return state;
        return run(()=>{
          const result=clone(config.update(clone(state),clone(event)));
          if (!result || Array.isArray(result) || typeof result!=='object') throw Error('无效策略状态');
          return result;
        },state);
      }
    };
  }
  return {resolve};
})();
