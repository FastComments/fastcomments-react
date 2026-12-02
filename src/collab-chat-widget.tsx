import {FastCommentsCollabChatWidgetConfig} from "fastcomments-typescript";
import {MutableRefObject} from "react";
import {ScriptLoader} from "./script-loader";
import {FastCommentsWidgetBase, WidgetConstructor} from "./widget-base";

interface CollabChatWidgetInstance {
  destroy: Function,
  update: Function
}

export interface FastCommentsCollabChatWidgetConfigReact extends FastCommentsCollabChatWidgetConfig {
  targetRef: MutableRefObject<any>;
}

export class FastCommentsCollabChatWidget extends FastCommentsWidgetBase<FastCommentsCollabChatWidgetConfigReact, CollabChatWidgetInstance> {

  static widgetLoader: ScriptLoader = new ScriptLoader();

  protected readonly definition = {
    globalName: 'FastCommentsCollabChat',
    scriptName: 'embed-collab-chat',
    scriptVersion: 2,
    scriptId: 'fastcomments-collab-chat-script',
    idPrefix: 'fastcomments-collab-chat-widget',
    errorMessage: 'Oh no! The comments section could not be loaded.',
    loader: FastCommentsCollabChatWidget.widgetLoader
  };

  protected getTargetElement() {
    return this.props.targetRef && this.props.targetRef.current;
  }

  protected createInstance(widgetConstructor: WidgetConstructor, element: HTMLElement) {
    this.createInstanceWithCallback(widgetConstructor, element);
  }
}
