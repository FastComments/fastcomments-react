import * as React from 'react'
import {cloneDeep, isEqual, omit} from 'lodash';
import {ScriptLoader} from "./script-loader";

export enum LoadStatus {
  Started,
  ScriptLoaded,
  Error
}

export interface FastCommentsState {
  status: LoadStatus,
  widgetId: string | null
}

export interface WidgetInstance {
  destroy?: Function,
  close?: Function,
  update?: Function
}

export interface WidgetDefinition {
  /** The global the script defines. **/
  globalName: string,
  /** The script file name on the CDN, without the extension. **/
  scriptName: string,
  /**
   * Increase when an older script does not work with this wrapper, since browsers cache scripts for a week.
   * The CDN only refreshes the URLs listed in fastcomments-cdn-cache-invalidate, so add it there first.
   **/
  scriptVersion?: number,
  scriptId: string,
  idPrefix: string,
  errorMessage: string,
  loader: ScriptLoader
}

export type WidgetConstructor = (element: HTMLElement, config: object, cb?: (error: unknown, instance: unknown) => void) => unknown;

export abstract class FastCommentsWidgetBase<P extends { region?: string }, I extends WidgetInstance> extends React.Component<P, FastCommentsState> {

  lastWidgetInstance: I | null = null;

  /** The props the current widget reflects. Null when there is no widget. **/
  private appliedProps: Readonly<P> | null = null;
  /** Identifies the last attempt to create an instance, since earlier ones can finish later, or never. **/
  private lastAttempt: object | null = null;
  private isActive = false;

  protected abstract readonly definition: WidgetDefinition;

  constructor(props: P) {
    super(props);
    this.state = {
      status: LoadStatus.Started,
      widgetId: null,
    };
  }

  // Runs again without a new component instance in StrictMode, and when Activity or Suspense show hidden content.
  componentDidMount() {
    this.isActive = true;
    if (!this.state.widgetId) {
      this.setState({
        widgetId: `${this.definition.idPrefix}-${Math.random()}-${Date.now()}`
      });
    }
    if (this.state.status === LoadStatus.ScriptLoaded) {
      this.applyProps();
    } else if (this.state.status === LoadStatus.Started) {
      this.loadInstance();
    }
  }

  shouldComponentUpdate(nextProps: P) {
    return !isEqual(this.props, nextProps);
  }

  componentDidUpdate() {
    if (this.state.status === LoadStatus.ScriptLoaded) {
      this.applyProps();
    }
  }

  componentWillUnmount() {
    this.isActive = false;
    this.destroyInstance();
  }

  async loadInstance() {
    const {globalName, scriptName, scriptVersion, scriptId, loader} = this.definition;
    let status = LoadStatus.ScriptLoaded;
    try {
      if (!this.getWidgetConstructor(globalName)) {
        const host = this.props.region === 'eu' ? 'https://cdn-eu.fastcomments.com' : 'https://cdn.fastcomments.com';
        const version = scriptVersion ? `?v=${scriptVersion}` : '';
        await loader.insertScript(`${host}/js/${scriptName}.min.js${version}`, scriptId, window.document.body);
      }
    } catch (e) {
      console.error('FastComments Script Load Failure', e);
      status = LoadStatus.Error;
    }
    // When inactive, componentDidMount starts over if we are shown again.
    if (this.isActive) {
      this.setState({status});
      this.forceUpdate();
    }
  }

  /** Recreates the widget with the current props. **/
  reset() {
    this.destroyInstance();
    this.instantiateWidget();
  }

  instantiateWidget() {
    const element = this.getTargetElement();
    const widgetConstructor = this.getWidgetConstructor(this.definition.globalName);
    if (!element || !widgetConstructor) {
      return;
    }
    this.appliedProps = this.props;
    this.createInstance(widgetConstructor, element);
  }

  protected getTargetElement(): HTMLElement | null {
    return this.state.widgetId ? document.getElementById(this.state.widgetId) : null;
  }

  /** Always a copy, since the widgets write to their config, including to nested objects like sso. **/
  protected getConfig(): object {
    return cloneDeep(omit(this.props, 'targetRef'));
  }

  protected createInstance(widgetConstructor: WidgetConstructor, element: HTMLElement) {
    this.lastWidgetInstance = (widgetConstructor(element, this.getConfig()) as I | null | undefined) || null;
  }

  /** For widgets that load something before they can be created. **/
  protected createInstanceWithCallback(widgetConstructor: WidgetConstructor, element: HTMLElement) {
    const attempt = this.lastAttempt = {};
    widgetConstructor(element, this.getConfig(), (error, result) => {
      const instance = error ? null : result as I | null;
      if (attempt !== this.lastAttempt) {
        this.destroy(instance);
      } else if (!this.isActive) {
        this.appliedProps = null;
        this.destroy(instance);
      } else {
        if (error) {
          console.error('FastComments Widget Load Failure', this.definition.globalName, error);
        }
        this.lastWidgetInstance = instance;
      }
    });
  }

  /** Returns false if the widget has to be recreated. **/
  protected updateDarkMode(): boolean {
    return false;
  }

  private applyProps() {
    const appliedProps = this.appliedProps;
    if (appliedProps && isEqual(appliedProps, this.props)) {
      return;
    }
    if (appliedProps && this.lastWidgetInstance && isEqual(omit(appliedProps, 'hasDarkBackground'), omit(this.props, 'hasDarkBackground'))) {
      if (this.updateDarkMode()) {
        this.appliedProps = this.props;
        return;
      }
    }
    this.reset();
  }

  private destroyInstance() {
    const instance = this.lastWidgetInstance;
    if (!instance) {
      // Either nothing was created, or the widget gave us no way to remove it, in which case appliedProps has to stay
      // so that being shown again does not add a second one.
      return;
    }
    this.lastWidgetInstance = null;
    this.appliedProps = null;
    this.destroy(instance);
  }

  private destroy(instance: I | null) {
    if (instance && instance.destroy) {
      instance.destroy();
    } else if (instance && instance.close) {
      instance.close();
    }
  }

  private getWidgetConstructor(globalName: string): WidgetConstructor | undefined {
    return (window as unknown as Record<string, WidgetConstructor | undefined>)[globalName];
  }

  render() {
    return (<div>
        {this.state.widgetId ? <div
          id={this.state.widgetId}>{this.state.status === LoadStatus.Error ? this.definition.errorMessage : ''}</div> : ''}
      </div>
    )
  }
}
