import {FastCommentsLiveChatWidgetConfig} from "fastcomments-typescript";
import {ScriptLoader} from "./script-loader";
import {FastCommentsWidgetBase} from "./widget-base";

interface LiveChatWidgetInstance {
  destroy: Function,
  update: Function
}

export class FastCommentsLiveChatWidget extends FastCommentsWidgetBase<FastCommentsLiveChatWidgetConfig, LiveChatWidgetInstance> {

  static widgetLoader: ScriptLoader = new ScriptLoader();

  protected readonly definition = {
    globalName: 'FastCommentsLiveChat',
    scriptName: 'embed-live-chat',
    scriptId: 'fastcomments-live-chat-script',
    idPrefix: 'fastcomments-live-chat-widget',
    errorMessage: 'Oh no! The comments section could not be loaded.',
    loader: FastCommentsLiveChatWidget.widgetLoader
  };

  protected updateDarkMode() {
    this.lastWidgetInstance = this.lastWidgetInstance!.update(this.getConfig());
    return true;
  }
}
