// @vitest-environment jsdom
import * as React from 'react';
import {act} from 'react';
import {createRoot, Root} from 'react-dom/client';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
  FastCommentsCollabChatWidget,
  FastCommentsCommentCountWidget,
  FastCommentsCommentWidget,
  FastCommentsImageChatWidget,
  FastCommentsLiveChatWidget,
  FastCommentsReviewsSummaryWidget,
  FastCommentsUserActivityFeedWidget
} from '.';

type Config = Record<string, unknown>;

interface FakeInstance {
  config: Config;
  alive: boolean;
  inPlaceUpdates: number;
  destroy: () => void;
  update: (config: Config) => FakeInstance;
}

const win = window as unknown as Record<string, unknown>;
let instances: FakeInstance[] = [];

function alive() {
  return instances.filter((instance) => instance.alive);
}

// Same contract as embed-core: compares against the config it was created with, updates dark mode in place and
// otherwise destroys itself and returns a replacement.
function createFake(element: HTMLElement, config: Config): FakeInstance {
  const current = {...config};
  const node = document.createElement('i');
  node.textContent = String(config.urlId || config.userId);
  element.append(node);
  const instance: FakeInstance = {
    config: current,
    alive: true,
    inPlaceUpdates: 0,
    destroy() {
      instance.alive = false;
      element.innerHTML = '';
    },
    update(newConfig) {
      const changed = Object.keys(newConfig).filter((key) => JSON.stringify(current[key]) !== JSON.stringify(newConfig[key]));
      if (changed.length === 1 && changed[0] === 'hasDarkBackground') {
        current.hasDarkBackground = newConfig.hasDarkBackground;
        instance.inPlaceUpdates++;
        return instance;
      }
      instance.destroy();
      return createFake(element, newConfig);
    }
  };
  instances.push(instance);
  return instance;
}

let root: Root;
let host: HTMLElement;

beforeEach(() => {
  (globalThis as unknown as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  instances = [];
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  ['FastCommentsUI', 'FastCommentsLiveChat', 'FastCommentsCommentCount', 'FastCommentsCollabChat', 'FastCommentsImageChat',
    'FastCommentsReviewsSummaryWidget', 'FastCommentsUserActivity'].forEach((name) => delete win[name]);
});

async function render(node: React.ReactNode) {
  await act(async () => root.render(node));
}

describe.each([
  ['FastCommentsUI', FastCommentsCommentWidget],
  ['FastCommentsLiveChat', FastCommentsLiveChatWidget]
] as const)('%s', (globalName, Widget: React.ComponentType<any>) => {
  beforeEach(() => {
    win[globalName] = createFake;
  });

  it('keeps exactly one instance alive, and the ref pointed at it, across urlId changes', async () => {
    const ref = React.createRef<any>();
    for (const urlId of ['a', 'b', 'c', 'a']) {
      await render(<Widget ref={ref} tenantId="demo" urlId={urlId}/>);
      expect(alive().map((instance) => instance.config.urlId)).toEqual([urlId]);
      expect(ref.current.lastWidgetInstance).toBe(alive()[0]);
    }
  });

  it('applies a urlId change that returns to an earlier urlId with a different dark mode', async () => {
    await render(<Widget tenantId="demo" urlId="a" hasDarkBackground={false}/>);
    await render(<Widget tenantId="demo" urlId="b" hasDarkBackground={false}/>);
    await render(<Widget tenantId="demo" urlId="a" hasDarkBackground={true}/>);
    expect(alive().map((instance) => [instance.config.urlId, instance.config.hasDarkBackground])).toEqual([['a', true]]);
  });

  it('applies a removed prop that is changed together with dark mode', async () => {
    await render(<Widget tenantId="demo" urlId="a" hasDarkBackground={false}/>);
    await render(<Widget tenantId="demo" hasDarkBackground={true}/>);
    expect(alive().map((instance) => instance.config.urlId)).toEqual([undefined]);
  });

  it('updates dark mode without recreating the widget, including after a urlId change', async () => {
    await render(<Widget tenantId="demo" urlId="a" hasDarkBackground={false}/>);
    await render(<Widget tenantId="demo" urlId="b" hasDarkBackground={false}/>);
    const [before] = alive();
    await render(<Widget tenantId="demo" urlId="b" hasDarkBackground={true}/>);
    expect(alive()).toEqual([before]);
    expect(before.inPlaceUpdates).toBe(1);
  });

  it('creates one instance in StrictMode', async () => {
    await render(<React.StrictMode><Widget tenantId="demo" urlId="a"/></React.StrictMode>);
    expect(instances.length).toBe(1);
  });

  it('destroys on unmount', async () => {
    await render(<Widget tenantId="demo" urlId="a"/>);
    await render(<Widget tenantId="demo" urlId="b"/>);
    await render(null);
    expect(instances.length).toBe(2);
    expect(alive()).toEqual([]);
  });

  it('survives being hidden and shown by Activity', async () => {
    const tree = (mode: 'visible' | 'hidden', urlId: string) =>
      <React.Activity mode={mode}><Widget tenantId="demo" urlId={urlId}/></React.Activity>;
    await render(tree('visible', 'a'));
    await render(tree('hidden', 'a'));
    expect(alive()).toEqual([]);
    await render(tree('visible', 'a'));
    expect(alive().map((instance) => instance.config.urlId)).toEqual(['a']);
    await render(tree('visible', 'b'));
    expect(alive().map((instance) => instance.config.urlId)).toEqual(['b']);
    await render(tree('hidden', 'c'));
    await render(tree('visible', 'c'));
    expect(alive().map((instance) => instance.config.urlId)).toEqual(['c']);
    expect(host.querySelectorAll('i').length).toBe(1);
  });
});

describe('script loading', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function holdScript() {
    let finish: (ok: boolean) => Promise<void> = async () => {
    };
    const promise = new Promise((resolve, reject) => {
      finish = (ok) => act(async () => ok ? resolve(undefined) : reject());
    });
    vi.spyOn(FastCommentsCommentWidget.widgetLoader, 'insertScript').mockReturnValue(promise);
    return (ok: boolean) => finish(ok);
  }

  it('uses the latest urlId when it changes before the script loads', async () => {
    const finish = holdScript();
    await render(<FastCommentsCommentWidget tenantId="demo" urlId="a"/>);
    await render(<FastCommentsCommentWidget tenantId="demo" urlId="b"/>);
    win.FastCommentsUI = createFake;
    await finish(true);
    expect(instances.map((instance) => instance.config.urlId)).toEqual(['b']);
  });

  it('creates nothing when unmounted before the script loads', async () => {
    const finish = holdScript();
    await render(<FastCommentsCommentWidget tenantId="demo" urlId="a"/>);
    await render(null);
    win.FastCommentsUI = createFake;
    await finish(true);
    expect(instances).toEqual([]);
  });

  it('creates one instance when hidden and shown before the script loads', async () => {
    const finish = holdScript();
    const tree = (mode: 'visible' | 'hidden') =>
      <React.Activity mode={mode}><FastCommentsCommentWidget tenantId="demo" urlId="a"/></React.Activity>;
    await render(tree('visible'));
    await render(tree('hidden'));
    await render(tree('visible'));
    win.FastCommentsUI = createFake;
    await finish(true);
    expect(instances.length).toBe(1);
  });

  it('shows the error when the script fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {
    });
    const finish = holdScript();
    await render(<FastCommentsCommentWidget tenantId="demo" urlId="a"/>);
    await finish(false);
    expect(host.textContent).toContain('could not be loaded');
  });
});

describe('FastCommentsCommentCountWidget', () => {
  it('closes the previous count even though update() returns nothing', async () => {
    win.FastCommentsCommentCount = (element: HTMLElement, config: Config) => {
      const fake = createFake(element, config);
      return {
        destroy: fake.destroy, update: (newConfig: Config) => {
          fake.destroy();
          createFake(element, newConfig);
        }
      };
    };
    for (const urlId of ['a', 'b', 'c']) {
      await render(<FastCommentsCommentCountWidget tenantId="demo" urlId={urlId}/>);
      expect(alive().map((instance) => instance.config.urlId)).toEqual([urlId]);
    }
    await render(null);
    expect(alive()).toEqual([]);
  });
});

describe('FastCommentsReviewsSummaryWidget', () => {
  it('closes the previous summary, which is returned synchronously and only has close()', async () => {
    win.FastCommentsReviewsSummaryWidget = (element: HTMLElement, config: Config) => {
      const fake = createFake(element, config);
      return {close: fake.destroy};
    };
    for (const urlId of ['a', 'b', 'c']) {
      await render(<FastCommentsReviewsSummaryWidget tenantId="demo" urlId={urlId}/>);
      expect(alive().map((instance) => instance.config.urlId)).toEqual([urlId]);
    }
    await render(null);
    expect(alive()).toEqual([]);
  });
});

describe('FastCommentsUserActivityFeedWidget', () => {
  let ready: (() => void)[] = [];

  // Same contract as embed-user-activity: the instance arrives in a callback, and only that first instance's update()
  // adds the activity config, so whatever update() returns cannot be reused.
  function install(isAsync: boolean) {
    ready = [];
    const wrap = (config: Config) => ({...config, isActivity: true});
    win.FastCommentsUserActivity = (element: HTMLElement, config: Config, cb: (error: unknown, instance: FakeInstance) => void) => {
      const load = () => {
        const fake = createFake(element, wrap(config));
        const update = fake.update;
        fake.update = (newConfig) => update(wrap(newConfig));
        cb(null, fake);
      };
      if (isAsync) {
        ready.push(load);
      } else {
        load();
      }
    };
  }

  const flush = () => act(async () => ready.splice(0).forEach((load) => load()));
  const state = () => alive().map((instance) => [instance.config.userId, instance.config.isActivity]);

  it('keeps one instance with the activity config across changes', async () => {
    install(false);
    const ref = React.createRef<FastCommentsUserActivityFeedWidget>();
    for (const userId of ['a', 'b', 'c']) {
      await render(<FastCommentsUserActivityFeedWidget ref={ref} tenantId="demo" userId={userId}/>);
      expect(state()).toEqual([[userId, true]]);
      expect(ref.current!.lastWidgetInstance).toBe(alive()[0]);
    }
  });

  it('keeps the activity config when a dark mode change could not be applied in place', async () => {
    install(false);
    const onInit = () => {
    };
    const ref = React.createRef<FastCommentsUserActivityFeedWidget>();
    await render(<FastCommentsUserActivityFeedWidget ref={ref} tenantId="demo" userId="a" hasDarkBackground={false} onInit={onInit}/>);
    const element = host.querySelector('i')!.parentElement!;
    instances[0].update = () => {
      instances[0].destroy();
      return createFake(element, {userId: 'raw'});
    };
    await render(<FastCommentsUserActivityFeedWidget ref={ref} tenantId="demo" userId="a" hasDarkBackground={true} onInit={onInit}/>);
    expect(state()).toEqual([['a', true]]);
    expect(ref.current!.lastWidgetInstance).toBe(alive()[0]);
  });

  it('shows the latest user when it changes while the first one is loading', async () => {
    install(true);
    await render(<FastCommentsUserActivityFeedWidget tenantId="demo" userId="a"/>);
    await render(<FastCommentsUserActivityFeedWidget tenantId="demo" userId="b"/>);
    await flush();
    await flush();
    expect(state()).toEqual([['b', true]]);
  });

  it('keeps the latest user when the first one arrives last', async () => {
    install(true);
    const ref = React.createRef<FastCommentsUserActivityFeedWidget>();
    await render(<FastCommentsUserActivityFeedWidget ref={ref} tenantId="demo" userId="a"/>);
    await render(<FastCommentsUserActivityFeedWidget ref={ref} tenantId="demo" userId="b"/>);
    ready.reverse();
    await flush();
    expect(state()).toEqual([['b', true]]);
    expect(Array.from(host.querySelectorAll('i')).map((node) => node.textContent)).toEqual(['b']);
    expect(ref.current!.lastWidgetInstance).toBe(alive()[0]);
  });

  it('applies a change, and reset(), after a load that never finished', async () => {
    install(true);
    const ref = React.createRef<FastCommentsUserActivityFeedWidget>();
    await render(<FastCommentsUserActivityFeedWidget ref={ref} tenantId="demo" userId="a"/>);
    ready = [];
    await render(<FastCommentsUserActivityFeedWidget ref={ref} tenantId="demo" userId="b"/>);
    await flush();
    expect(state()).toEqual([['b', true]]);
    await render(<FastCommentsUserActivityFeedWidget ref={ref} tenantId="demo" userId="c"/>);
    ready = [];
    await act(async () => ref.current!.reset());
    await flush();
    expect(state()).toEqual([['c', true]]);
  });

  it('updates dark mode in place with an inline sso object that the embed writes to', async () => {
    win.FastCommentsUserActivity = (element: HTMLElement, config: Config, cb: (error: unknown, instance: FakeInstance) => void) => {
      (config.sso as Config).tenantId = config.tenantId;
      const fake = createFake(element, config);
      const update = fake.update;
      fake.update = (newConfig) => {
        (newConfig.sso as Config).tenantId = newConfig.tenantId;
        return update(newConfig);
      };
      cb(null, fake);
    };
    for (const isDark of [false, true, false]) {
      const sso = {userDataJSONBase64: 'a', verificationHash: 'b', timestamp: 1};
      await render(<FastCommentsUserActivityFeedWidget tenantId="demo" userId="a" hasDarkBackground={isDark} sso={sso}/>);
      expect(sso).not.toHaveProperty('tenantId');
    }
    expect(instances.map((instance) => instance.inPlaceUpdates)).toEqual([2]);
  });

  it('destroys an instance that arrives after unmount', async () => {
    install(true);
    await render(<FastCommentsUserActivityFeedWidget tenantId="demo" userId="a"/>);
    await render(null);
    await flush();
    expect(instances.length).toBe(1);
    expect(alive()).toEqual([]);
  });
});

describe('targetRef widgets', () => {
  function Page(props: { Widget: React.ComponentType<any>, urlId: string, mode?: 'visible' | 'hidden' }) {
    const targetRef = React.useRef(null);
    return <div>
      <div ref={targetRef}/>
      <React.Activity mode={props.mode || 'visible'}><props.Widget tenantId="demo" urlId={props.urlId} targetRef={targetRef}/></React.Activity>
    </div>;
  }

  it('collab chat replaces its instance, and never passes targetRef to the embed', async () => {
    win.FastCommentsCollabChat = (element: HTMLElement, config: Config, cb: (error: unknown, instance: FakeInstance) => void) => {
      cb(null, createFake(element, config));
    };
    for (const urlId of ['a', 'b', 'c']) {
      await render(<Page Widget={FastCommentsCollabChatWidget} urlId={urlId}/>);
      expect(alive().map((instance) => instance.config.urlId)).toEqual([urlId]);
    }
    expect(instances.some((instance) => 'targetRef' in instance.config)).toBe(false);
    await render(null);
    expect(alive()).toEqual([]);
  });

  it('collab chat applies a change after a load that never finished', async () => {
    const ready: (() => void)[] = [];
    win.FastCommentsCollabChat = (element: HTMLElement, config: Config, cb: (error: unknown, instance: FakeInstance) => void) => {
      ready.push(() => cb(null, createFake(element, config)));
    };
    await render(<Page Widget={FastCommentsCollabChatWidget} urlId="a"/>);
    await render(<Page Widget={FastCommentsCollabChatWidget} urlId="b"/>);
    expect(ready.length).toBe(2);
    await act(async () => ready[1]());
    expect(alive().map((instance) => instance.config.urlId)).toEqual(['b']);
  });

  it('collab chat stays quiet about a load that failed after unmount', async () => {
    const onError = vi.spyOn(console, 'error').mockImplementation(() => {
    });
    let fail = () => {
    };
    win.FastCommentsCollabChat = (_element: HTMLElement, _config: Config, cb: (error: unknown, instance: null) => void) => {
      fail = () => cb(new Error('the target is gone'), null);
    };
    await render(<Page Widget={FastCommentsCollabChatWidget} urlId="a"/>);
    await render(null);
    await act(async () => fail());
    expect(onError).not.toHaveBeenCalled();
    onError.mockRestore();
  });

  it('collab chat does not load a script cached before it passed on its instance', async () => {
    const insertScript = vi.spyOn(FastCommentsCollabChatWidget.widgetLoader, 'insertScript').mockResolvedValue(undefined);
    await render(<Page Widget={FastCommentsCollabChatWidget} urlId="a"/>);
    expect(insertScript.mock.calls.map((call) => call[0])).toEqual(['https://cdn.fastcomments.com/js/embed-collab-chat.min.js?v=2']);
    insertScript.mockRestore();
  });

  it('does not stack a widget that returns no instance when shown again', async () => {
    win.FastCommentsImageChat = (element: HTMLElement, config: Config) => {
      createFake(element, config);
    };
    await render(<Page Widget={FastCommentsImageChatWidget} urlId="a"/>);
    await render(<Page Widget={FastCommentsImageChatWidget} urlId="a" mode="hidden"/>);
    await render(<Page Widget={FastCommentsImageChatWidget} urlId="a" mode="visible"/>);
    expect(instances.length).toBe(1);
  });
});
