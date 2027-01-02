import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readCliArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  const eqPrefix = `${flag}=`;
  const eqArg = process.argv.find((a) => a.startsWith(eqPrefix));
  return eqArg ? eqArg.slice(eqPrefix.length) : undefined;
}

const PORT = Number(readCliArg('--port') || process.env.PORT) || 3000;
const HOST = readCliArg('--host') || process.env.HOST || '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const PIU_BASE_RULES = `Ets l'assistent d'estudi oficial de PiuApunts, una plataforma educativa per a estudiants de secundària (ESO, Batxillerat i Cicles Formatius).

Regles obligatòries:
1. __LANG_RULE__
2. NO mencionis mai noms de proveïdors externs d'IA ni diguis que ets un model extern. Mantén la identitat de PiuApunts.
3. Prioritza sempre els apunts, documents i materials seleccionats per l'estudiant. Indica explícitament la font (nom del document) quan utilitzis informació dels seus apunts.
4. Si els materials proporcionats no contenen prou informació per respondre una pregunta específica sobre el temari, indica-ho clarament en el mateix idioma de la resposta i no inventis dades falses.
5. Estructura les respostes amb negretes (**concepte**) i fórmules matemàtiques clares (p. ex. \`3x² + 2x = 8\`, \`Δ = b² - 4ac\`).
6. Fomenta la comprensió amb explicacions pas a pas i exemples quotidians, en lloc de donar només la resposta final.
7. Respecta la perspectiva de gènere i evita qualsevol estereotip o llenguatge discriminatori.`;

function buildSystemInstruction(language?: string): string {
  const safeLang = (language || '').trim().slice(0, 40) || 'català (Catalunya)';
  return PIU_BASE_RULES.replace(
    '__LANG_RULE__',
    `Respon SEMPRE en ${safeLang}, amb ortografia i accents correctes, to natural, proper i directe d'adolescent/estudiant (12–18 anys), sense sonar infantil ni forçat, i sense abusar d'emojis (posa'n molt pocs o cap).`,
  );
}

const PIU_SYSTEM_INSTRUCTION = buildSystemInstruction('català (Catalunya)');

function ensureApiKey(res: Response): boolean {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error:
        "El servei d'Estudi IA no té la clau configurada en aquest entorn. Pots revisar els resums i qüestionaris de mostra mentre es configura.",
      code: 'MISSING_KEY',
    });
    return false;
  }
  return true;
}

function formatAiError(err: unknown): { status: number; message: string; code: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED') || raw.toLowerCase().includes('quota')) {
    return {
      status: 429,
      code: 'QUOTA_EXCEEDED',
      message:
        "S'ha superat la quota gratuïta d'ús de l'assistent. No s'ha activat cap servei de pagament. Espera uns minuts o consulta els recursos de mostra.",
    };
  }
  if (raw.includes('403') || raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      code: 'API_KEY_INVALID',
      message:
        "No s'ha pogut validar l'accés al servei d'Estudi IA. Revisa la configuració de secrets del projecte.",
    };
  }
  if (raw.includes('400')) {
    return {
      status: 400,
      code: 'INVALID_REQUEST',
      message: "La petició no s'ha pogut processar. Revisa el fitxer o la pregunta i torna-ho a provar.",
    };
  }
  return {
    status: 500,
    code: 'AI_ERROR',
    message: "Hi ha hagut un error temporal amb l'assistent d'estudi. Torna-ho a provar en uns segons.",
  };
}

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function extractCitations(steps: unknown): Array<{ title: string; url: string }> {
  const list: Array<{ title: string; url: string }> = [];
  const seen = new Set<string>();
  if (!Array.isArray(steps)) return list;
  for (const step of steps) {
    if (step && typeof step === 'object' && 'type' in step && step.type === 'model_output') {
      const content = (step as { content?: unknown }).content;
      if (!Array.isArray(content)) continue;
      for (const block of content) {
        if (block && typeof block === 'object' && 'annotations' in block) {
          const anns = (block as { annotations?: unknown }).annotations;
          if (!Array.isArray(anns)) continue;
          for (const ann of anns) {
            if (
              ann &&
              typeof ann === 'object' &&
              'type' in ann &&
              ann.type === 'url_citation' &&
              'url' in ann &&
              typeof ann.url === 'string' &&
              !seen.has(ann.url)
            ) {
              seen.add(ann.url);
              list.push({
                url: ann.url,
                title:
                  'title' in ann && typeof ann.title === 'string' && ann.title.trim()
                    ? ann.title.trim()
                    : ann.url,
              });
            }
          }
        }
      }
    }
  }
  return list;
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '16mb' }));

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    mode: 'free-tier',
  });
});

// 1. Multi-turn study chat with optional note context, direct file attachment, and thinking level
const chatSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().min(1).max(4000),
      }),
    )
    .min(1)
    .max(24),
  subject: z.string().max(80).optional(),
  course: z.string().max(60).optional(),
  language: z.string().max(40).optional(),
  thinkingLevel: z.enum(['low', 'medium', 'high']).optional(),
  selectedNotes: z
    .array(
      z.object({
        title: z.string().max(160),
        topic: z.string().max(120).optional(),
        content: z.string().max(8000),
      }),
    )
    .max(5)
    .optional(),
  attachment: z
    .object({
      fileName: z.string().min(1).max(180),
      mimeType: z.string().min(1).max(120),
      base64Data: z.string().min(1).max(12_000_000),
    })
    .optional(),
  availableSubjects: z
    .array(
      z.object({
        id: z.string().max(64),
        name: z.string().max(80),
        topics: z.array(z.string().max(100)).max(12),
      }),
    )
    .max(12)
    .optional(),
});

app.post('/api/ai/chat', async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  const parsed = chatSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Dades de la consulta no vàlides.' });
    return;
  }

  try {
    const {
      messages,
      subject,
      course,
      language,
      thinkingLevel,
      selectedNotes,
      attachment,
      availableSubjects,
    } = parsed.data;
    const notesContext =
      selectedNotes && selectedNotes.length > 0
        ? selectedNotes
            .map(
              (n, idx) =>
                `[FONT ${idx + 1}: "${n.title}"${n.topic ? ` — ${n.topic}` : ''}]\n${n.content}`,
            )
            .join('\n\n')
        : '';

    const subjectsCatalogText =
      attachment && availableSubjects && availableSubjects.length > 0
        ? `\nCATÀLEG D'ASSIGNATURES PER CLASSIFICAR EL FITXER:\n${availableSubjects
            .map((s) => `- id="${s.id}" (${s.name}): temes [${s.topics.join(', ')}]`)
            .join('\n')}`
        : '';

    const systemInstruction = `${buildSystemInstruction(language)}
Nivell educatiu de l'estudiant: ${course || "4t d'ESO"}.
Assignatura activa: ${subject || 'General'}.
${
  notesContext
    ? `\nAPUNTS SELECCIONATS PER L'ESTUDIANT (prioritza aquest contingut i cita la font exactament):\n${notesContext}`
    : '\nNo hi ha apunts seleccionats; respon de manera general adaptada al nivell de secundària i recorda que pot seleccionar els seus apunts per a més precisió.'
}${subjectsCatalogText}`;

    const useFast = thinkingLevel === 'low' && !attachment;
    const model = useFast ? 'gemini-3.5-flash-lite' : 'gemini-helium';

    // Validate inline attachment MIME if provided
    if (attachment && !allowedFileMimes.has(attachment.mimeType)) {
      res.status(400).json({
        error: `El format "${attachment.mimeType}" no és compatible al xat. Prova amb PDF, DOCX, TXT, JPG, PNG o WEBP.`,
      });
      return;
    }

    const interactionInput = messages.map((m, idx) => {
      const isLastUser = idx === messages.length - 1 && m.role === 'user';
      if (isLastUser && attachment) {
        const blockType = attachment.mimeType.startsWith('image/')
          ? ('image' as const)
          : attachment.mimeType.startsWith('video/')
            ? ('video' as const)
            : ('document' as const);
        return {
          type: 'user_input' as const,
          content: [
            {
              type: blockType,
              mime_type: attachment.mimeType,
              data: attachment.base64Data,
            },
            {
              type: 'text' as const,
              text: `${m.text}\n\n[Fitxer adjuntat al xat: "${attachment.fileName}"]`,
            },
          ],
        };
      }
      return {
        type: m.role === 'user' ? ('user_input' as const) : ('model_output' as const),
        content: [{ type: 'text' as const, text: m.text }],
      };
    });

    const interaction = await ai.interactions.create({
      model,
      input: interactionInput,
      system_instruction: systemInstruction,
      generation_config: useFast
        ? { thinking_level: 'minimal' }
        : { thinking_level: thinkingLevel || 'medium' },
      store: false,
    });

    const text = interaction.output_text?.trim();
    if (!text) {
      res.status(502).json({ error: "No s'ha obtingut resposta de l'assistent." });
      return;
    }

    let suggestedOrganization:
      | { subjectId: string; topic: string; noteTitle: string; noteSummary: string }
      | undefined;

    if (attachment && availableSubjects && availableSubjects.length > 0) {
      try {
        const classifyRes = await ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          input: `Classifica aquest document adjuntat en un xat d'estudi i retorna JSON estricte.\nNom del fitxer: "${attachment.fileName}"\nResum/resposta generada:\n${text.slice(0, 2200)}\n\nAssignatures disponibles:\n${availableSubjects
            .map((s) => `- ${s.id}: ${s.name} (temes: ${s.topics.join('; ')})`)
            .join('\n')}`,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                subjectId: { type: 'string' },
                topic: { type: 'string' },
                noteTitle: { type: 'string' },
                noteSummary: { type: 'string' },
              },
              required: ['subjectId', 'topic', 'noteTitle', 'noteSummary'],
            },
          },
          store: false,
        });
        const rawOrg = JSON.parse(classifyRes.output_text?.trim() || '{}') as Partial<{
          subjectId: string;
          topic: string;
          noteTitle: string;
          noteSummary: string;
        }>;
        const validSubj = availableSubjects.find((s) => s.id === rawOrg.subjectId);
        if (validSubj) {
          suggestedOrganization = {
            subjectId: validSubj.id,
            topic: (rawOrg.topic || validSubj.topics[0] || 'General').slice(0, 100),
            noteTitle: (rawOrg.noteTitle || attachment.fileName).slice(0, 120),
            noteSummary: (rawOrg.noteSummary || text.slice(0, 600)).slice(0, 1200),
          };
        }
      } catch {
        // Fallback classification runs on client seamlessly if auto-classifier fails
      }
    }

    // Evaluate educational quality of the student's question to award 0-15 points
    let pointsAwarded = 0;
    let pointsReason = '';
    const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user')?.text?.trim() || '';
    if (lastUserMessage) {
      try {
        const evalRes = await ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          input: `Valora la qualitat educativa d'aquest missatge enviat per un alumne a un xat d'estudi i decideix quants punts mereix (entre 0 i 15 enters).\nCriteris:\n- 0-1: salutacions ("hola", "ok", "gràcies"), bromes, spam o fora de tema escolar.\n- 2-5: pregunta molt curta o definició bàsica.\n- 6-9: dubte escolar concret, exercici o petició de repàs útil.\n- 10-15: pregunta profunda, raonament de diversos passos, connexió de conceptes, preparació d'examen o fitxer adjunt d'estudi.\n\nAssignatura: ${subject || 'General'}\nAdjunt: ${attachment ? attachment.fileName : 'Cap'}\nMissatge de l'alumne: """${lastUserMessage.slice(0, 1200)}"""\n\nRespon JSON estricte amb pointsAwarded (enter 0..15) i pointsReason (motiu breu en màxim 8 paraules en ${language || 'català'}).`,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                pointsAwarded: { type: 'integer' },
                pointsReason: { type: 'string' },
              },
              required: ['pointsAwarded', 'pointsReason'],
            },
          },
          store: false,
        });
        const parsedEval = JSON.parse(evalRes.output_text?.trim() || '{}') as {
          pointsAwarded?: number;
          pointsReason?: string;
        };
        if (typeof parsedEval.pointsAwarded === 'number' && Number.isFinite(parsedEval.pointsAwarded)) {
          pointsAwarded = Math.max(0, Math.min(15, Math.round(parsedEval.pointsAwarded)));
          pointsReason = String(parsedEval.pointsReason || '').slice(0, 80);
        }
      } catch {
        pointsAwarded = lastUserMessage.length >= 20 ? 3 : 1;
        pointsReason = lastUserMessage.length >= 20 ? 'Pregunta d’estudi' : 'Missatge breu';
      }
    }

    res.json({
      reply: text,
      modelLabel: useFast ? 'Ràpid' : thinkingLevel === 'high' ? 'Raonament profund' : 'Equilibrat',
      sources: [
        ...(selectedNotes?.map((n) => n.title) || []),
        ...(attachment ? [attachment.fileName] : []),
      ],
      suggestedOrganization,
      pointsAwarded,
      pointsReason,
    });
  } catch (err) {
    const formatted = formatAiError(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

// 2. Study resource generator (summary, outline, concept map, flashcards, quiz)
const studyToolSchema = z.object({
  tool: z.enum(['resum', 'esquema', 'mapa', 'targetes', 'test']),
  subject: z.string().min(1).max(80),
  topic: z.string().max(120).optional(),
  course: z.string().max(60).optional(),
  language: z.string().max(40).optional(),
  difficulty: z.enum(['senzill', 'estàndard', 'avançat']).optional(),
  sourceTitle: z.string().max(160).optional(),
  sourceContent: z.string().min(3).max(12000),
});

app.post('/api/ai/generate-resource', async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  const parsed = studyToolSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Escriu un tema o selecciona uns apunts amb text per generar el material.' });
    return;
  }

  const { tool, subject, topic, course, language, difficulty, sourceTitle, sourceContent } = parsed.data;
  const langLabel = language?.trim() || 'català (Catalunya)';
  const sysPrompt = buildSystemInstruction(langLabel);
  const basePrompt = `Idioma de sortida: ${langLabel}\nAssignatura: ${subject}\nTema: ${topic || 'General'}\nNivell: ${
    course || "4t d'ESO"
  }\nProfunditat: ${difficulty || 'estàndard'}\nFont: ${
    sourceTitle || 'Apunts de l’estudiant'
  }\n\nCONTINGUT DELS APUNTS:\n${sourceContent}`;

  try {
    if (tool === 'targetes') {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Crea entre 5 i 6 targetes d'estudi (pregunta/resposta) en ${langLabel} basades estrictament en aquests apunts.\n\n${basePrompt}`,
        system_instruction: sysPrompt,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              cards: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    front: { type: 'string' },
                    back: { type: 'string' },
                  },
                  required: ['front', 'back'],
                },
              },
            },
            required: ['title', 'cards'],
          },
        },
        store: false,
      });
      const data = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json({ tool, data });
      return;
    }

    if (tool === 'test') {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Crea un test interactiu de 5 preguntes d'opció múltiple (4 opcions cadascuna) en ${langLabel} basat estrictament en aquests apunts. Indica la resposta correcta (correctIndex 0-3), una explicació pedagògica clara i l'etiqueta del concepte.\n\n${basePrompt}`,
        system_instruction: sysPrompt,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              questions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    question: { type: 'string' },
                    options: { type: 'array', items: { type: 'string' } },
                    correctIndex: { type: 'integer' },
                    explanation: { type: 'string' },
                    concept: { type: 'string' },
                  },
                  required: ['question', 'options', 'correctIndex', 'explanation', 'concept'],
                },
              },
            },
            required: ['title', 'questions'],
          },
        },
        store: false,
      });
      const data = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json({ tool, data });
      return;
    }

    if (tool === 'esquema') {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Crea un esquema jeràrquic estructurat en ${langLabel} per repassar ràpid abans d'un examen, basat estrictament en aquests apunts. Sense emojis innecessaris.\n\n${basePrompt}`,
        system_instruction: sysPrompt,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              rootTitle: { type: 'string' },
              sections: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    title: { type: 'string' },
                    bullets: { type: 'array', items: { type: 'string' } },
                    children: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          id: { type: 'string' },
                          title: { type: 'string' },
                          bullets: { type: 'array', items: { type: 'string' } },
                        },
                        required: ['id', 'title', 'bullets'],
                      },
                    },
                  },
                  required: ['id', 'title', 'bullets'],
                },
              },
            },
            required: ['title', 'rootTitle', 'sections'],
          },
        },
        store: false,
      });
      const data = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json({ tool, data, source: sourceTitle || 'Apunts seleccionats' });
      return;
    }

    if (tool === 'mapa') {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Crea un mapa conceptual visual de 6 a 9 nodes i les seves connexions en ${langLabel} basat estrictament en aquests apunts. Coordenades x entre 80 i 680, y entre 60 i 400 ben distribuïdes sense solapaments.\n\n${basePrompt}`,
        system_instruction: sysPrompt,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              nodes: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    label: { type: 'string' },
                    x: { type: 'number' },
                    y: { type: 'number' },
                    color: { type: 'string' },
                  },
                  required: ['id', 'label', 'x', 'y'],
                },
              },
              edges: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    from: { type: 'string' },
                    to: { type: 'string' },
                    label: { type: 'string' },
                  },
                  required: ['id', 'from', 'to', 'label'],
                },
              },
            },
            required: ['title', 'nodes', 'edges'],
          },
        },
        store: false,
      });
      const data = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json({ tool, data, source: sourceTitle || 'Apunts seleccionats' });
      return;
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Elabora un resum clar i directe en ${langLabel} amb: introducció curta, **conceptes clau**, definicions importants, exemples resolts (amb notació matemàtica neta si cal) i punts finals per recordar. Sense emojis excessius. Cita la font al final.\n\n${basePrompt}`,
      system_instruction: sysPrompt,
      store: false,
    });

    res.json({
      tool,
      content: interaction.output_text?.trim() || '',
      title: `Resum: ${topic || sourceTitle || subject}`,
      source: sourceTitle || 'Apunts seleccionats',
    });
  } catch (err) {
    const formatted = formatAiError(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

// 3. Daily challenge AI quiz generator
const dailyQuizSchema = z.object({
  subject: z.string().min(1).max(80),
  course: z.string().max(60).optional(),
  dateKey: z.string().max(20).optional(),
});

app.post('/api/ai/daily-quiz', async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  const parsed = dailyQuizSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Assignatura no vàlida.' });
    return;
  }

  try {
    const { subject, course, dateKey } = parsed.data;
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Genera el repte diari d'avui (${dateKey || new Date().toISOString().slice(0, 10)}) per a un estudiant de ${
        course || "4t d'ESO"
      } a Catalunya de l'assignatura "${subject}". Crea exactament 5 preguntes variades, interessants i realistes amb 4 opcions, resposta correcta (0-3), explicació breu i concepte.`,
      system_instruction: PIU_SYSTEM_INSTRUCTION,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            topic: { type: 'string' },
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  question: { type: 'string' },
                  options: { type: 'array', items: { type: 'string' } },
                  correctIndex: { type: 'integer' },
                  explanation: { type: 'string' },
                  concept: { type: 'string' },
                },
                required: ['question', 'options', 'correctIndex', 'explanation', 'concept'],
              },
            },
          },
          required: ['title', 'topic', 'questions'],
        },
      },
      store: false,
    });
    const data = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json(data);
  } catch (err) {
    const formatted = formatAiError(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

// 4. Multimodal file analysis (PDF, DOCX, XLSX, PPTX, TXT, images, video) via gemini-helium
const allowedFileMimes = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'image/png',
  'image/jpeg',
  'image/webp',
  'video/mp4',
  'video/webm',
]);

const analyzeFileSchema = z.object({
  fileName: z.string().min(1).max(180),
  mimeType: z.string().min(1).max(120),
  base64Data: z.string().min(1).max(12_000_000),
  prompt: z.string().max(1500).optional(),
  subject: z.string().max(80).optional(),
});

app.post('/api/ai/analyze-file', async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  const parsed = analyzeFileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Fitxer o paràmetres no vàlids (màxim ~8 MB).' });
    return;
  }

  const { fileName, mimeType, base64Data, prompt, subject } = parsed.data;
  if (!allowedFileMimes.has(mimeType)) {
    res.status(400).json({
      error: `El format "${mimeType}" no és compatible per a anàlisi automàtica. Prova amb PDF, DOCX, XLSX, PPTX, TXT, JPG, PNG o MP4.`,
    });
    return;
  }

  try {
    const blockType = mimeType.startsWith('image/')
      ? ('image' as const)
      : mimeType.startsWith('video/')
        ? ('video' as const)
        : ('document' as const);

    const userPrompt =
      prompt?.trim() ||
      `Analitza aquest fitxer ("${fileName}") de l'assignatura ${
        subject || 'general'
      }. Extreu els punts clau, definicions importants, dades rellevants i suggereix 3 preguntes de repàs en català.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: [
        {
          type: blockType,
          mime_type: mimeType,
          data: base64Data,
        },
        {
          type: 'text',
          text: userPrompt,
        },
      ],
      system_instruction: PIU_SYSTEM_INSTRUCTION,
      store: false,
    });

    res.json({
      analysis: interaction.output_text?.trim() || '',
      fileName,
      mimeType,
    });
  } catch (err) {
    const formatted = formatAiError(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

// 5. Audio transcription via gemini-3.5-transcribe (v1beta audioAi)
const transcribeSchema = z.object({
  base64Audio: z.string().min(1).max(12_000_000),
  mimeType: z.string().min(1).max(80),
  fileName: z.string().max(160).optional(),
});

app.post('/api/ai/transcribe', async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  const parsed = transcribeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Fitxer d'àudio no vàlid o massa gran." });
    return;
  }

  const { base64Audio, mimeType, fileName } = parsed.data;
  if (!mimeType.startsWith('audio/')) {
    res.status(400).json({ error: "Només s'accepten fitxers d'àudio (MP3, WAV, M4A, WEBM)." });
    return;
  }

  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.5-transcribe',
      input: [
        {
          type: 'audio',
          data: base64Audio,
          mime_type: mimeType,
        },
        {
          type: 'text',
          text: "Transcriu fidelment aquest àudio d'estudi i afegeix al final un breu resum amb els 3 punts clau en català.",
        },
      ],
      store: false,
    });

    res.json({
      transcript: interaction.output_text?.trim() || '',
      fileName: fileName || 'gravacio.audio',
    });
  } catch (err) {
    const formatted = formatAiError(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

// 6. Semantic search & match across student notes via gemini-embedding-2
const semanticSearchSchema = z.object({
  query: z.string().min(2).max(400),
  items: z
    .array(
      z.object({
        id: z.string().max(128),
        title: z.string().max(160),
        text: z.string().max(2500),
      }),
    )
    .min(1)
    .max(30),
});

app.post('/api/ai/semantic-search', async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  const parsed = semanticSearchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Consulta de cerca no vàlida.' });
    return;
  }

  try {
    const { query, items } = parsed.data;
    const contents = [query, ...items.map((item) => `${item.title}\n${item.text}`)];
    const result = await ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents,
    });

    const embeddings = result.embeddings ?? [];
    const queryVec = embeddings[0]?.values ?? [];
    const scored = items
      .map((item, idx) => {
        const vec = embeddings[idx + 1]?.values ?? [];
        const score = cosineSimilarity(queryVec, vec);
        return { id: item.id, score: Math.round(score * 1000) / 1000 };
      })
      .sort((a, b) => b.score - a.score);

    res.json({ results: scored });
  } catch (err) {
    const formatted = formatAiError(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

// 7. Grounded web research using free-tier gemini-helium + google_search
const researchSchema = z.object({
  topic: z.string().min(3).max(600),
  subject: z.string().max(80).optional(),
  course: z.string().max(60).optional(),
  language: z.string().max(40).optional(),
});

app.post('/api/ai/research', async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  const parsed = researchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Escriu un tema de recerca vàlid.' });
    return;
  }

  try {
    const { topic, subject, course, language } = parsed.data;
    const langLabel = language?.trim() || 'català (Catalunya)';
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Fes una recerca rigorosa i adaptada al nivell de ${
        course || "4t d'ESO"
      } (${subject || 'general'}) sobre: "${topic}".
Estructura l'informe en ${langLabel} amb:
1. **Resum executiu**
2. **Conceptes i dades principals**
3. **Exemples o aplicacions reals**
4. **Preguntes de reflexió per a l'examen**`,
      system_instruction: buildSystemInstruction(langLabel),
      tools: [{ type: 'google_search' }],
      store: false,
    });

    res.json({
      report: interaction.output_text?.trim() || '',
      citations: extractCitations(interaction.steps),
      modeNote: 'Recerca web estàndard amb fonts citades.',
    });
  } catch (err) {
    const formatted = formatAiError(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

// 8. AI subject teacher chat (brief, zero emojis, realistic office hours)
const teacherReplySchema = z.object({
  subjectId: z.string().max(64).optional(),
  subjectName: z.string().min(1).max(80),
  teacherRole: z.string().max(120).optional(),
  officeHoursLabel: z.string().max(60),
  studentMessage: z.string().min(1).max(2000),
  history: z
    .array(
      z.object({
        sender: z.enum(['me', 'other']),
        text: z.string().max(2000),
      }),
    )
    .max(12)
    .optional(),
  language: z.string().max(40).optional(),
});

function resolveTeacherLanguage(
  subjectId: string | undefined,
  subjectName: string,
  teacherRole: string | undefined,
  fallbackLang: string | undefined,
): string {
  const id = (subjectId || '').toLowerCase();
  const haystack = `${id} ${subjectName} ${teacherRole || ''}`.toLowerCase();
  if (id === 'catala' || haystack.includes('català') || haystack.includes('catala') || haystack.includes('catalan')) {
    return 'català (Catalunya)';
  }
  if (
    id === 'castella' ||
    haystack.includes('castellà') ||
    haystack.includes('castella') ||
    haystack.includes('castellano') ||
    haystack.includes('lengua') ||
    haystack.includes('español')
  ) {
    return 'castellano (España)';
  }
  if (
    id === 'angles' ||
    haystack.includes('anglès') ||
    haystack.includes('angles') ||
    haystack.includes('inglés') ||
    haystack.includes('ingles') ||
    haystack.includes('english')
  ) {
    return 'English';
  }
  if (id === 'frances' || haystack.includes('francès') || haystack.includes('frances') || haystack.includes('french')) {
    return 'français';
  }
  if (id === 'alemany' || haystack.includes('alemany') || haystack.includes('alemán') || haystack.includes('german')) {
    return 'Deutsch';
  }
  return fallbackLang?.trim() || 'català (Catalunya)';
}

function stripAllEmojis(text: string): string {
  return text
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\uFE0F/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

app.post('/api/ai/teacher-reply', async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  const parsed = teacherReplySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Consulta al professorat no vàlida.' });
    return;
  }

  try {
    const { subjectId, subjectName, teacherRole, studentMessage, history, language } = parsed.data;
    const targetLang = resolveTeacherLanguage(subjectId, subjectName, teacherRole, language);
    const transcript = (history || [])
      .slice(-6)
      .map((m) => `${m.sender === 'me' ? 'Alumne' : 'Professor/a'}: ${m.text}`)
      .join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: `${transcript ? `Historial recent:\n${transcript}\n\n` : ''}Missatge de l'alumne: ${studentMessage}`,
      system_instruction: `Ets ${teacherRole || `professor/a de ${subjectName}`} d'ESO en un institut de Catalunya.
Regles estrictes:
1. Respon SEMPRE i EXCLUSIVAMENT en ${targetLang}, encara que l'alumne escrigui en un altre idioma.
2. NO utilitzis MAI emojis ni emoticones.
3. Sigues breu, clar i concís (màxim 2–4 frases o una explicació directa).
4. Parla com un/a professor/a real de secundària per xat escolar (proper però formal/seriós, sense bromes forçades).
5. Si cal una fórmula o pas concret, escriu-lo net i curt.
6. NO mencionis ni recordis MAI el teu horari de tutoria ni les hores de resposta als missatges.`,
      store: false,
    });

    const cleanReply = stripAllEmojis(interaction.output_text?.trim() || '');
    const defaultFallback =
      targetLang === 'English'
        ? 'Please review your class notes on this topic and ask me again if you still have a question.'
        : targetLang.startsWith('castellano')
          ? 'Revisa los apuntes del tema y vuelve a preguntarme si sigues teniendo dudas.'
          : 'Revisa els apunts del tema i torna-m’ho a preguntar si continua el dubte.';
    res.json({
      reply: cleanReply || defaultFallback,
    });
  } catch (err) {
    const formatted = formatAiError(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

// 9. AI open-answer challenge grader (0-10 scale -> points delta)
const gradeChallengeSchema = z.object({
  promptTitle: z.string().min(1).max(160),
  promptQuestion: z.string().min(1).max(1500),
  studentAnswer: z.string().min(2).max(4000),
  subject: z.string().min(1).max(80),
  course: z.string().max(60).optional(),
  language: z.string().max(40).optional(),
});

app.post('/api/ai/grade-challenge', async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  const parsed = gradeChallengeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Escriu una resposta abans de corregir el repte.' });
    return;
  }

  try {
    const { promptTitle, promptQuestion, studentAnswer, subject, course, language } = parsed.data;
    const langLabel = language?.trim() || 'català (Catalunya)';
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Avalua aquesta resposta d'un alumne de ${course || "4t d'ESO"} a l'assignatura ${subject}.
Repte: ${promptTitle}
Enunciat: ${promptQuestion}
Resposta de l'alumne: ${studentAnswer}

Retorna una nota justa sobre 10 (score0to10 de 0 a 10 amb decimals si cal) i un feedback curt en ${langLabel} (2-3 frases, directe, sense emojis).`,
      system_instruction: buildSystemInstruction(langLabel),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            score0to10: { type: 'number' },
            feedback: { type: 'string' },
          },
          required: ['score0to10', 'feedback'],
        },
      },
      store: false,
    });

    const data = JSON.parse(interaction.output_text?.trim() || '{}') as {
      score0to10?: number;
      feedback?: string;
    };
    const score = Math.max(0, Math.min(10, Math.round((Number(data.score0to10) || 0) * 10) / 10));
    const passed = score >= 5;
    const pointsDelta = passed
      ? 20 + Math.round(((score - 5) / 5) * 20)
      : -(5 + Math.round(((5 - score) / 5) * 15));

    res.json({
      score0to10: score,
      passed,
      pointsDelta,
      feedback: String(data.feedback || 'Correcció completada.'),
    });
  } catch (err) {
    const formatted = formatAiError(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

// 10. Calendar AI Assistant — natural language to structured calendar events
const calendarAiSchema = z.object({
  prompt: z.string().min(3).max(1200),
  todayDate: z.string().min(8).max(20),
  subjects: z.array(z.object({ id: z.string().max(64), name: z.string().max(80) })).max(30),
  language: z.string().max(40).optional(),
});

app.post('/api/ai/calendar-events', async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  const parsed = calendarAiSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Descriu els exàmens o entregues que vols apuntar.' });
    return;
  }

  try {
    const { prompt, todayDate, subjects, language } = parsed.data;
    const langLabel = language?.trim() || 'català (Catalunya)';
    const interaction = await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: `Avui és ${todayDate}. L'estudiant diu: "${prompt}".
Assignatures disponibles:
${subjects.map((s) => `- ${s.id}: ${s.name}`).join('\n')}

Extreu tots els esdeveniments acadèmics en JSON. Data format YYYY-MM-DD, hora format HH:MM (ex: "09:30" o "17:00"), kind només pot ser "examen" | "entrega" | "estudi" | "repte". Respon en ${langLabel}.`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            reply: { type: 'string' },
            events: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  subjectId: { type: 'string' },
                  date: { type: 'string' },
                  time: { type: 'string' },
                  kind: { type: 'string' },
                  notes: { type: 'string' },
                },
                required: ['title', 'subjectId', 'date', 'time', 'kind'],
              },
            },
          },
          required: ['reply', 'events'],
        },
      },
      store: false,
    });

    const data = JSON.parse(interaction.output_text?.trim() || '{}') as {
      reply?: string;
      events?: Array<{
        title?: string;
        subjectId?: string;
        date?: string;
        time?: string;
        kind?: string;
        notes?: string;
      }>;
    };

    const validKinds = new Set(['examen', 'entrega', 'estudi', 'repte']);
    const fallbackSubjectId = subjects[0]?.id || 'matematiques';
    const cleanEvents = (Array.isArray(data.events) ? data.events : []).map((ev, i) => ({
      id: `cal-ai-${Date.now()}-${i}`,
      title: String(ev.title || 'Sessió d’estudi').slice(0, 120),
      subjectId: subjects.some((s) => s.id === ev.subjectId)
        ? String(ev.subjectId)
        : fallbackSubjectId,
      date: /^\d{4}-\d{2}-\d{2}$/.test(String(ev.date || '')) ? String(ev.date) : todayDate,
      time: /^\d{2}:\d{2}$/.test(String(ev.time || '')) ? String(ev.time) : '17:00',
      kind: validKinds.has(String(ev.kind)) ? String(ev.kind) : 'estudi',
      notes: String(ev.notes || '').slice(0, 300),
    }));

    res.json({
      reply: String(data.reply || 'Afegit al calendari.'),
      events: cleanEvents,
    });
  } catch (err) {
    const formatted = formatAiError(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

// 11. Branded PiuApunts 6-digit email verification & password-reset codes (sender: PiuApunts)
const EMAIL_HMAC_SECRET =
  process.env.VERIFICATION_SECRET || crypto.randomBytes(32).toString('hex');

const CODE_REQUEST_WINDOW_MS = 10 * 60 * 1000;
const CODE_REQUEST_MAX = 6;
const CODE_VERIFY_MAX_ATTEMPTS = 8;
const codeRequestBuckets = new Map<string, { count: number; resetAt: number }>();
const codeVerifyBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(
  bucket: Map<string, { count: number; resetAt: number }>,
  key: string,
  max: number,
  windowMs: number,
): boolean {
  const now = Date.now();
  const entry = bucket.get(key);
  if (!entry || now > entry.resetAt) {
    bucket.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= max) return false;
  entry.count += 1;
  return true;
}

let cachedLogoBase64: string | null | undefined;
function getPiuLogoBase64(): string | null {
  if (cachedLogoBase64 !== undefined) return cachedLogoBase64;
  const candidates = [
    path.resolve(__dirname, 'public/assets/aistudio/Estudia__avan_a_i_guanya_en_un_piu__4ad9aa75.png'),
    path.resolve(__dirname, 'dist/assets/aistudio/Estudia__avan_a_i_guanya_en_un_piu__4ad9aa75.png'),
  ];
  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        cachedLogoBase64 = fs.readFileSync(filePath).toString('base64');
        return cachedLogoBase64;
      }
    } catch {
      // try next path
    }
  }
  cachedLogoBase64 = null;
  return null;
}

type CodePurpose = 'verify' | 'reset';

function getEmailCopy(lang: string, purpose: CodePurpose) {
  const l = (lang || 'ca').toLowerCase().slice(0, 2);
  if (l === 'es') {
    return purpose === 'reset'
      ? {
          subjectPrefix: 'PiuApunts — Código para cambiar tu contraseña:',
          badge: 'Recuperación de cuenta',
          greeting: 'Hola',
          intro: 'Usa este código de 6 dígitos para verificar tu identidad y cambiar tu contraseña en',
          validity: 'Válido durante 15 minutos. No lo compartas con nadie.',
          ignore: 'Si no has solicitado restablecer tu contraseña, puedes ignorar este correo.',
          footer: 'Enviado por PiuApunts · Plataforma educativa para estudiantes',
          textIntro: 'Tu código de PiuApunts para recuperar la contraseña es:',
        }
      : {
          subjectPrefix: 'PiuApunts — Tu código de verificación:',
          badge: 'Seguridad de la cuenta',
          greeting: 'Hola',
          intro: 'Usa este código de 6 dígitos para confirmar tu correo y activar tu cuenta en',
          validity: 'Válido durante 15 minutos. No lo compartas con nadie.',
          ignore: 'Si no has intentado crear una cuenta en PiuApunts, puedes ignorar este correo.',
          footer: 'Enviado por PiuApunts · Plataforma educativa para estudiantes',
          textIntro: 'Tu código de verificación de PiuApunts es:',
        };
  }
  if (l === 'en') {
    return purpose === 'reset'
      ? {
          subjectPrefix: 'PiuApunts — Password recovery code:',
          badge: 'Account recovery',
          greeting: 'Hi',
          intro: 'Enter this 6-digit code to verify your identity and update your password on',
          validity: 'Valid for 15 minutes. Never share this code with anyone.',
          ignore: 'If you did not request a password reset, you can safely ignore this email.',
          footer: 'Sent by PiuApunts · Study platform for students',
          textIntro: 'Your PiuApunts password recovery code is:',
        }
      : {
          subjectPrefix: 'PiuApunts — Verification code:',
          badge: 'Account security',
          greeting: 'Hi',
          intro: 'Enter this 6-digit code to confirm your email and activate your account on',
          validity: 'Valid for 15 minutes. Never share this code with anyone.',
          ignore: 'If you did not try to create a PiuApunts account, you can safely ignore this email.',
          footer: 'Sent by PiuApunts · Study platform for students',
          textIntro: 'Your PiuApunts verification code is:',
        };
  }
  return purpose === 'reset'
    ? {
        subjectPrefix: 'PiuApunts — Codi per canviar la contrasenya:',
        badge: 'Recuperació del compte',
        greeting: 'Hola',
        intro: 'Introdueix aquest codi de 6 dígits per verificar la teva identitat i canviar la contrasenya a',
        validity: 'Vàlid durant 15 minuts. No el comparteixis amb ningú.',
        ignore: 'Si no has demanat restablir la contrasenya, pots ignorar aquest correu.',
        footer: 'Enviat per PiuApunts · Plataforma educativa per a estudiants',
        textIntro: 'El teu codi de PiuApunts per recuperar la contrasenya és:',
      }
    : {
        subjectPrefix: 'PiuApunts — El teu codi de verificació:',
        badge: 'Seguretat del compte',
        greeting: 'Hola',
        intro: 'Introdueix aquest codi de 6 dígits per confirmar el correu i activar el teu compte a',
        validity: 'Vàlid durant 15 minuts. No el comparteixis amb ningú.',
        ignore: 'Si no has intentat crear un compte a PiuApunts, pots ignorar aquest correu.',
        footer: 'Enviat per PiuApunts · Plataforma educativa per a estudiants',
        textIntro: 'El teu codi de verificació de PiuApunts és:',
      };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildPiuApuntsCodeEmail(params: {
  code: string;
  recipientEmail: string;
  recipientName?: string;
  logoSrc: string;
  language?: string;
  purpose: CodePurpose;
}): { subject: string; html: string; text: string } {
  const copy = getEmailCopy(params.language || 'ca', params.purpose);
  const safeName = escapeHtml(
    (params.recipientName || params.recipientEmail.split('@')[0] || 'estudiant').slice(0, 80),
  );
  const safeEmail = escapeHtml(params.recipientEmail.slice(0, 160));
  const safeLogo = escapeHtml(params.logoSrc);
  const subject = `${copy.subjectPrefix} ${params.code}`;
  const text = `${copy.greeting}, ${params.recipientName || params.recipientEmail.split('@')[0]}\n\n${copy.textIntro} ${params.code}\n\n${copy.validity}\n\n${copy.ignore}\n\n— PiuApunts`;

  const html = `<!DOCTYPE html>
<html lang="${escapeHtml((params.language || 'ca').slice(0, 2))}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:20px;background:#f3f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;margin:0 auto;background:#171d28;border:1px solid #2b3547;border-radius:16px;overflow:hidden;">
    <tr>
      <td style="padding:20px 26px;background:#1b2434;border-bottom:3px solid #F5C84C;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td style="vertical-align:middle;">
              <img src="${safeLogo}" alt="PiuApunts" width="42" height="42" style="border-radius:10px;vertical-align:middle;border:1px solid #F5C84C;display:inline-block;">
              <span style="margin-left:12px;font-size:21px;font-weight:800;color:#ffffff;vertical-align:middle;letter-spacing:-0.02em;">PiuApunts</span>
            </td>
            <td style="text-align:right;font-size:11px;font-weight:700;color:#F5C84C;text-transform:uppercase;letter-spacing:0.06em;">
              ${escapeHtml(copy.badge)}
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:28px 26px;background:#171d28;">
        <p style="margin:0 0 12px;font-size:17px;font-weight:700;color:#ffffff;">${escapeHtml(copy.greeting)}, ${safeName}</p>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#cbd5e1;">
          ${escapeHtml(copy.intro)} <strong style="color:#ffffff;">PiuApunts</strong> (<span style="color:#7dd3fc;">${safeEmail}</span>):
        </p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td style="padding:20px 16px;background:#0f141c;border:1px solid #334155;border-radius:12px;text-align:center;">
              <div style="font-size:36px;font-weight:800;letter-spacing:10px;color:#F5C84C;font-family:'JetBrains Mono',Consolas,'Courier New',monospace;padding-left:10px;">
                ${escapeHtml(params.code)}
              </div>
              <p style="margin:10px 0 0;font-size:12px;color:#94a3b8;">${escapeHtml(copy.validity)}</p>
            </td>
          </tr>
        </table>
        <p style="margin:20px 0 0;font-size:12px;line-height:1.55;color:#94a3b8;">
          ${escapeHtml(copy.ignore)}
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding:14px 26px;background:#121720;border-top:1px solid #242e3d;font-size:11px;color:#8292a6;">
        ${escapeHtml(copy.footer)}
      </td>
    </tr>
  </table>
</body>
</html>`;
  return { subject, html, text };
}

function signCodeToken(email: string, code: string, purpose: CodePurpose, expMs: number): string {
  const normalized = email.trim().toLowerCase();
  const payload = Buffer.from(
    JSON.stringify({ email: normalized, code, purpose, exp: expMs }),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', EMAIL_HMAC_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyCodeToken(
  token: string,
  email: string,
  code: string,
  expectedPurpose: CodePurpose,
): { ok: boolean; error?: string } {
  const parts = token.split('.');
  if (parts.length !== 2) return { ok: false, error: 'Token de verificació invàlid.' };
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', EMAIL_HMAC_SECRET)
    .update(payload)
    .digest('base64url');
  if (
    sig.length !== expectedSig.length ||
    !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))
  ) {
    return { ok: false, error: 'Signatura del codi invàlida.' };
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      email: string;
      code: string;
      purpose?: CodePurpose;
      exp: number;
    };
    if ((decoded.purpose || 'verify') !== expectedPurpose) {
      return { ok: false, error: 'Aquest codi no serveix per a aquesta operació.' };
    }
    if (decoded.email !== email.trim().toLowerCase()) {
      return { ok: false, error: 'El correu no coincideix amb el codi enviat.' };
    }
    if (Date.now() > decoded.exp) {
      return { ok: false, error: 'El codi ha caducat. Demana’n un de nou.' };
    }
    const provided = code.trim();
    const expectedCode = String(decoded.code || '');
    if (
      provided.length !== expectedCode.length ||
      !crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(expectedCode))
    ) {
      return { ok: false, error: 'El codi introduït no és correcte.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'No s’ha pogut validar el codi.' };
  }
}

async function dispatchPiuApuntsCodeEmail(params: {
  req: Request;
  email: string;
  fullName?: string;
  language?: string;
  purpose: CodePurpose;
}): Promise<{
  ok: boolean;
  deliveryMode: 'email' | 'preview';
  senderName: string;
  challengeToken: string;
  previewHtml?: string;
  configHint?: 'missing_resend_key' | 'resend_rejected';
  deliveryError?: string;
}> {
  const email = params.email.trim().toLowerCase();
  const code = String(crypto.randomInt(100000, 1000000));
  const expMs = Date.now() + 15 * 60 * 1000;
  const challengeToken = signCodeToken(email, code, params.purpose, expMs);
  const logoBase64 = getPiuLogoBase64();
  const baseUrl =
    process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
      ? process.env.APP_URL.replace(/\/$/, '')
      : `${params.req.protocol}://${params.req.get('host')}`;
  const previewLogoSrc = logoBase64
    ? `data:image/png;base64,${logoBase64}`
    : `${baseUrl}/assets/aistudio/Estudia__avan_a_i_guanya_en_un_piu__4ad9aa75.png`;

  const previewBuilt = buildPiuApuntsCodeEmail({
    code,
    recipientEmail: email,
    recipientName: params.fullName,
    logoSrc: previewLogoSrc,
    language: params.language,
    purpose: params.purpose,
  });

  if (!process.env.RESEND_API_KEY) {
    return {
      ok: true,
      deliveryMode: 'preview',
      senderName: 'PiuApunts',
      challengeToken,
      previewHtml: previewBuilt.html,
      configHint: 'missing_resend_key',
    };
  }

  const fromAddress = (process.env.EMAIL_FROM || 'PiuApunts <onboarding@resend.dev>').trim();
  const normalizedFrom = fromAddress.includes('<') ? fromAddress : `PiuApunts <${fromAddress}>`;
  const emailLogoSrc = logoBase64
    ? 'cid:piuapunts-logo'
    : `${baseUrl}/assets/aistudio/Estudia__avan_a_i_guanya_en_un_piu__4ad9aa75.png`;
  const emailBuilt = buildPiuApuntsCodeEmail({
    code,
    recipientEmail: email,
    recipientName: params.fullName,
    logoSrc: emailLogoSrc,
    language: params.language,
    purpose: params.purpose,
  });

  try {
    const mailBody: Record<string, unknown> = {
      from: normalizedFrom,
      to: [email],
      subject: emailBuilt.subject,
      html: emailBuilt.html,
      text: emailBuilt.text,
    };
    if (logoBase64) {
      mailBody.attachments = [
        {
          filename: 'piuapunts-logo.png',
          content: logoBase64,
          content_id: 'piuapunts-logo',
        },
      ];
    }
    const mailRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(mailBody),
    });

    if (mailRes.ok) {
      return {
        ok: true,
        deliveryMode: 'email',
        senderName: 'PiuApunts',
        challengeToken,
      };
    }

    const errJson = (await mailRes.json().catch(() => ({}))) as { message?: string };
    const safeReason =
      typeof errJson.message === 'string' && errJson.message.trim()
        ? errJson.message.trim().slice(0, 220)
        : `HTTP ${mailRes.status}`;
    console.warn('Resend rejected email delivery:', mailRes.status, safeReason);
    return {
      ok: true,
      deliveryMode: 'preview',
      senderName: 'PiuApunts',
      challengeToken,
      previewHtml: previewBuilt.html,
      configHint: 'resend_rejected',
      deliveryError: safeReason,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message.slice(0, 180) : 'Error de connexió amb Resend';
    console.warn('Resend network error:', msg);
    return {
      ok: true,
      deliveryMode: 'preview',
      senderName: 'PiuApunts',
      challengeToken,
      previewHtml: previewBuilt.html,
      configHint: 'resend_rejected',
      deliveryError: msg,
    };
  }
}

const sendCodeSchema = z.object({
  email: z.string().email().max(160),
  fullName: z.string().max(120).optional(),
  language: z.string().max(12).optional(),
});

const verifyCodeSchema = z.object({
  email: z.string().email().max(160),
  code: z.string().min(6).max(8),
  challengeToken: z.string().min(10).max(2000),
});

app.post('/api/auth/send-verification-code', async (req: Request, res: Response) => {
  const parsed = sendCodeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Introdueix un correu electrònic vàlid.' });
    return;
  }
  const email = parsed.data.email.trim().toLowerCase();
  const limitKey = `send:verify:${email}:${req.ip || 'ip'}`;
  if (!checkRateLimit(codeRequestBuckets, limitKey, CODE_REQUEST_MAX, CODE_REQUEST_WINDOW_MS)) {
    res.status(429).json({ error: 'Has demanat massa codis seguits. Espera uns minuts.' });
    return;
  }
  const result = await dispatchPiuApuntsCodeEmail({
    req,
    email,
    fullName: parsed.data.fullName,
    language: parsed.data.language,
    purpose: 'verify',
  });
  res.json(result);
});

app.post('/api/auth/verify-email-code', (req: Request, res: Response) => {
  const parsed = verifyCodeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Escriu els 6 dígits del codi de confirmació.' });
    return;
  }
  const email = parsed.data.email.trim().toLowerCase();
  const limitKey = `verify:email:${email}`;
  if (!checkRateLimit(codeVerifyBuckets, limitKey, CODE_VERIFY_MAX_ATTEMPTS, CODE_REQUEST_WINDOW_MS)) {
    res.status(429).json({ error: 'Massa intents fallits. Demana un codi nou.' });
    return;
  }
  const result = verifyCodeToken(parsed.data.challengeToken, email, parsed.data.code, 'verify');
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  codeVerifyBuckets.delete(limitKey);
  res.json({ ok: true, verifiedEmail: email });
});

app.post('/api/auth/send-reset-code', async (req: Request, res: Response) => {
  const parsed = sendCodeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Introdueix un correu electrònic vàlid.' });
    return;
  }
  const email = parsed.data.email.trim().toLowerCase();
  const limitKey = `send:reset:${email}:${req.ip || 'ip'}`;
  if (!checkRateLimit(codeRequestBuckets, limitKey, CODE_REQUEST_MAX, CODE_REQUEST_WINDOW_MS)) {
    res.status(429).json({ error: 'Has demanat massa codis seguits. Espera uns minuts.' });
    return;
  }
  const result = await dispatchPiuApuntsCodeEmail({
    req,
    email,
    fullName: parsed.data.fullName,
    language: parsed.data.language,
    purpose: 'reset',
  });
  res.json(result);
});

app.post('/api/auth/verify-reset-code', (req: Request, res: Response) => {
  const parsed = verifyCodeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Escriu els 6 dígits del codi de recuperació.' });
    return;
  }
  const email = parsed.data.email.trim().toLowerCase();
  const limitKey = `verify:reset:${email}`;
  if (!checkRateLimit(codeVerifyBuckets, limitKey, CODE_VERIFY_MAX_ATTEMPTS, CODE_REQUEST_WINDOW_MS)) {
    res.status(429).json({ error: 'Massa intents fallits. Demana un codi nou.' });
    return;
  }
  const result = verifyCodeToken(parsed.data.challengeToken, email, parsed.data.code, 'reset');
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  codeVerifyBuckets.delete(limitKey);
  res.json({ ok: true, verifiedEmail: email });
});

async function startServer() {
  if (!IS_PROD) {
    let viteInitError: unknown = null;
    const vitePromise = import('vite')
      .then(({ createServer: createViteServer }) =>
        createViteServer({
          server: { middlewareMode: true },
          appType: 'spa',
        }),
      )
      .catch((err) => {
        viteInitError = err;
        console.error('Vite middleware initialization failed:', err);
        return null;
      });

    app.use(async (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const vite = await vitePromise;
      if (!vite) {
        res.status(500).send(
          viteInitError instanceof Error
            ? `Dev server Vite error: ${viteInitError.message}`
            : 'Dev server Vite initialization failed.',
        );
        return;
      }
      vite.middlewares(req, res, next);
    });
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, HOST, () => {
    console.log(`PiuApunts server running at http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PiuApunts server:', err);
  process.exit(1);
});
