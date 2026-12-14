import type {
  FeatureCallPart,
  LookupPart,
  StreamedPartKind,
  UserMessage,
} from "./conversation";

/**
 * Everything the Chat use-cases report. Each event names its Conversation,
 * so one reducer can fold events for every Conversation the app holds.
 * Reply events name the Assistant's Message by `messageId`, and Part events
 * name the Part by its `index` in that Message. `replyRequested` means the
 * app asked the Assistant for a Reply; `replyStarted` means the Assistant
 * accepted and is now streaming it.
 */
export type ChatEvent =
  | {
      readonly type: "messageSent";
      readonly conversationId: string;
      readonly message: UserMessage;
    }
  | {
      readonly type: "replyRequested";
      readonly conversationId: string;
      readonly messageId: string;
      readonly createdAt: string;
    }
  | {
      readonly type: "replyStarted";
      readonly conversationId: string;
      readonly messageId: string;
    }
  | {
      readonly type: "partStarted";
      readonly conversationId: string;
      readonly messageId: string;
      readonly index: number;
      readonly kind: StreamedPartKind;
    }
  | {
      readonly type: "textDelta";
      readonly conversationId: string;
      readonly messageId: string;
      readonly index: number;
      readonly text: string;
    }
  | {
      readonly type: "partFinished";
      readonly conversationId: string;
      readonly messageId: string;
      readonly index: number;
    }
  | {
      /** A Feature Call Part, whole: it needs no `partFinished`. */
      readonly type: "featureCalled";
      readonly conversationId: string;
      readonly messageId: string;
      readonly index: number;
      readonly name: FeatureCallPart["name"];
      readonly args: FeatureCallPart["args"];
    }
  | {
      /** A Lookup Part, whole: it needs no `partFinished`. */
      readonly type: "lookedUp";
      readonly conversationId: string;
      readonly messageId: string;
      readonly index: number;
      readonly label: LookupPart["label"];
      readonly ok: LookupPart["ok"];
      readonly passages: LookupPart["passages"];
    }
  | {
      readonly type: "replyFinished";
      readonly conversationId: string;
      readonly messageId: string;
    }
  | {
      readonly type: "replyStopped";
      readonly conversationId: string;
      readonly messageId: string;
    }
  | {
      readonly type: "replyFailed";
      readonly conversationId: string;
      readonly messageId: string;
      /** A message for the User, never a raw error. */
      readonly error: string;
    }
  | { readonly type: "conversationArchived"; readonly conversationId: string }
  | {
      readonly type: "conversationUnarchived";
      readonly conversationId: string;
    };
