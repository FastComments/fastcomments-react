import {FastCommentsImageChatWidgetConfig} from "fastcomments-typescript";
import {MutableRefObject} from "react";
import {ScriptLoader} from "./script-loader";
import {FastCommentsWidgetBase} from "./widget-base";

interface ImageChatWidgetInstance {
  destroy: Function,
  update: Function
}

export interface FastCommentsImageChatWidgetConfigReact extends FastCommentsImageChatWidgetConfig {
  targetRef: MutableRefObject<any>;
}

export class FastCommentsImageChatWidget extends FastCommentsWidgetBase<FastCommentsImageChatWidgetConfigReact, ImageChatWidgetInstance> {

  static widgetLoader: ScriptLoader = new ScriptLoader();

  protected readonly definition = {
    globalName: 'FastCommentsImageChat',
    scriptName: 'embed-image-chat',
    scriptId: 'fastcomments-image-chat-script',
    idPrefix: 'fastcomments-image-chat-widget',
    errorMessage: 'Oh no! The comments section could not be loaded.',
    loader: FastCommentsImageChatWidget.widgetLoader
  };

  protected getTargetElement() {
    return this.props.targetRef && this.props.targetRef.current;
  }
}
