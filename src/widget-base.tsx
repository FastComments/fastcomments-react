import * as React from 'react'
import {isEqual, omit} from 'lodash';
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
  private isCreating = false;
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
    const {globalName, scriptName, scriptId, loader} = this.definition;
    let status = LoadStatus.ScriptLoaded;
    try {
      if (!this.getWidgetConstructor(globalName)) {
        const host = this.props.region === 'eu' ? 'https://cdn-eu.fastcomments.com' : 'https://cdn.fastcomments.com';
        await loader.insertScript(`${host}/js/${scriptName}.min.js`, scriptId, window.document.body);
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
    if (this.isCreating) {
      return;
    }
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
    this.isCreating = true;
    try {
      this.createInstance(widgetConstructor, element);
    } catch (e) {
      this.isCreating = false;
      throw e;
    }
  }

  protected getTargetElement(): HTMLElement | null {
    return this.state.widgetId ? document.getElementById(this.state.widgetId) : null;
  }

  /** Always a new object, since the widgets write to their config and React freezes props. **/
  protected getConfig(): object {
    return omit(this.props, 'targetRef');
  }

  protected createInstance(widgetConstructor: WidgetConstructor, element: HTMLElement) {
    this.setInstance(widgetConstructor(element, this.getConfig()));
  }

  /** For widgets that load something before they can be created. **/
  protected createInstanceWithCallback(widgetConstructor: WidgetConstructor, element: HTMLElement) {
    widgetConstructor(element, this.getConfig(), (error, instance) => {
      if (error) {
        console.error('FastComments Widget Load Failure', this.definition.globalName, error);
      }
      this.setInstance(error ? null : instance);
    });
  }

  private setInstance(instance: unknown) {
    this.isCreating = false;
    this.lastWidgetInstance = (instance as I | null | undefined) || null;
    if (!this.isActive) {
      this.destroyInstance();
    } else {
      this.applyProps(); // they may have changed while the instance was being created
    }
  }

  /** Returns false if the widget has to be recreated. **/
  protected updateDarkMode(): boolean {
    return false;
  }

  private applyProps() {
    const appliedProps = this.appliedProps;
    if (this.isCreating || (appliedProps && isEqual(appliedProps, this.props))) {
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
    if (instance.destroy) {
      instance.destroy();
    } else if (instance.close) {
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
