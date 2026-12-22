import type { FaqConfig } from "../../shared/widget-config.ts";
import { parseScope, scopeText } from "./scope.ts";

export type FaqSettings = FaqConfig & { enabled: boolean };

/** Empty: a made-up answer could end up published as the store's policy. */
export const DEFAULT_FAQ: FaqSettings = { enabled: false, questions: [] };

export const MAX_QUESTIONS = 30;
export const MAX_QUESTION = 120;
export const MAX_ANSWER = 1000;
const SPARE_ROWS = 3;

/** The form as text, to give back what was typed when something is wrong. */
export type FaqForm = {
	enabled: boolean;
	questions: { question: string; answer: string; scope: string }[];
};

const text = (value: unknown) =>
	typeof value === "string" ? value.replaceAll("\r\n", "\n").trim() : "";

const withSpareRows = (questions: FaqForm["questions"]) => [
	...questions,
	...Array.from(
		{ length: Math.min(SPARE_ROWS, MAX_QUESTIONS - questions.length) },
		() => ({ question: "", answer: "", scope: "" }),
	),
];

export function readFaqForm(body: Record<string, unknown>): FaqForm {
	const questions = Array.from({ length: MAX_QUESTIONS }, (_, index) => ({
		question: text(body[`question${index}`]),
		answer: text(body[`answer${index}`]),
		scope: text(body[`scope${index}`]),
	})).filter((row) => row.question || row.answer || row.scope);
	return {
		enabled: body.enabled === "on",
		questions: withSpareRows(questions),
	};
}

export const faqForm = ({ enabled, questions }: FaqSettings): FaqForm => ({
	enabled,
	questions: withSpareRows(
		questions.map(({ question, answer, ...scope }) => ({
			question,
			answer,
			scope: scopeText(scope),
		})),
	),
});

export function parseFaqForm(
	form: FaqForm,
): { settings: FaqSettings } | { error: string } {
	const questions: FaqSettings["questions"] = [];
	for (const [index, { question, answer, scope }] of form.questions.entries()) {
		if (!question && !answer && !scope) continue;
		const name = `Pregunta ${index + 1}`;
		if (!question) return { error: `${name}: falta la pregunta.` };
		if (!answer) return { error: `${name}: falta la respuesta.` };
		if (question.length > MAX_QUESTION) {
			return {
				error: `${name}: la pregunta puede tener hasta ${MAX_QUESTION} caracteres.`,
			};
		}
		if (answer.length > MAX_ANSWER) {
			return {
				error: `${name}: la respuesta puede tener hasta ${MAX_ANSWER} caracteres.`,
			};
		}
		const result = parseScope(scope);
		if ("error" in result) return { error: `${name}: ${result.error}` };
		questions.push({ question, answer, ...result.scope });
	}
	if (form.enabled && questions.length === 0) {
		return { error: "Cargá al menos una pregunta para mostrar el widget." };
	}
	return { settings: { enabled: form.enabled, questions } };
}
