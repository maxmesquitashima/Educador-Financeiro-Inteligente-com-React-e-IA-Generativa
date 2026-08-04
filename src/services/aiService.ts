interface OpenAIResponse {
  choices: {
    message: {
      content: string
    }
  }[]
}

interface GeminiResponse {
  candidates: {
    content: {
      parts: { text: string }[]
    }
  }[]
}

export interface InsightData {
  feasibility: {
    status: 'viable' | 'needs_adjustment' | 'unfeasible'
    content: string
  }
  diagnosis: {
    content: string
  }
  suggestions: {
    items: string[]
  }
  extraIncome: {
    items: string[]
  }
  investment: {
    items: string[]
  }
  motivation: {
    content: string
  }
}

const cleanJsonResponse = (text: string): string => {
  return text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
}

const callGeminiAPI = async (prompt: string, apiKey: string, retries = 2): Promise<string> => {
  const model = 'gemini-2.0-flash'
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`

  for (let attempt = 0; attempt <= retries; attempt++) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
        },
      }),
    })

    if (response.status === 429 && attempt < retries) {
      await new Promise((resolve) => setTimeout(resolve, 3000 * (attempt + 1)))
      continue
    }

    if (!response.ok) {
      let errorMessage = `Erro na API do Gemini (${response.status})`
      try {
        const errorJson = await response.json()
        if (response.status === 429) {
          errorMessage = 'Limite de requisições por minuto do Gemini atingido.'
        } else if (errorJson?.error?.message) {
          errorMessage = `Gemini API Error (${response.status}): ${errorJson.error.message}`
        }
      } catch {
        // ignore
      }
      throw new Error(errorMessage)
    }

    const data = (await response.json()) as GeminiResponse
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || ''
    return cleanJsonResponse(rawText)
  }

  throw new Error('Limite de requisições por minuto do Gemini atingido.')
}

const callOpenAIAPI = async (prompt: string, apiKey: string) => {
  const url = 'https://api.openai.com/v1/chat/completions'

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content:
            'Você é um educador financeiro inteligente. Forneça respostas estritamente no formato JSON solicitado pelo usuário.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      response_format: { type: 'json_object' },
    }),
  })

  if (!response.ok) {
    let errorMessage = `Erro na requisição OpenAI (${response.status})`
    try {
      const errorJson = await response.json()
      if (errorJson?.error?.message) {
        errorMessage = `OpenAI API Error (${response.status}): ${errorJson.error.message}`
      }
    } catch {
      // ignore
    }
    throw new Error(errorMessage)
  }

  const data = (await response.json()) as OpenAIResponse
  const rawText = data.choices?.[0]?.message?.content || ''
  return cleanJsonResponse(rawText)
}

const getMockInsight = (): InsightData => {
  return {
    feasibility: {
      status: 'viable',
      content:
        'Sua meta é totalmente viável! Com a reorganização dos seus gastos e um plano de economia constante, você conseguirá atingir seu objetivo no prazo estipulado.',
    },
    diagnosis: {
      content:
        'Sua renda cobre os custos essenciais, mas cerca de 35% do orçamento está comprometido com despesas não prioritárias ou dívidas recorrentes. Reduzir pequenos excessos criará uma margem segura.',
    },
    suggestions: {
      items: [
        'Revise assinaturas e serviços recorrentes que você pouco utiliza.',
        'Estabeleça um teto semanal para gastos variáveis e de lazer.',
        'Substitua pequenas compras diárias por alternativas mais econômicas.',
      ],
    },
    extraIncome: {
      items: [
        'Ofereça prestação de serviços freelances na sua área de atuação.',
        'Desapegue de itens, eletrodomésticos ou roupas paradas vendendo online.',
        'Aproveite habilidades pessoais para produzir e vender produtos artesanais.',
      ],
    },
    investment: {
      items: [
        'Mantenha sua reserva de emergência em Tesouro Selic ou CDB de liquidez diária (100% do CDI).',
        'Separe o valor da sua meta mensalmente assim que receber seu salário.',
      ],
    },
    motivation: {
      content:
        'Parabéns pela iniciativa de simular sua meta! O primeiro passo para o sucesso financeiro é o planejamento constante. Você está no caminho certo!',
    },
  }
}

export const getInsight = async (prompt: string) => {
  const geminiKey = import.meta.env.VITE_GEMINI_API_KEY
  const openAIKey = import.meta.env.VITE_OPENAI_API_KEY

  // 1. Tenta usar o Gemini primeiro
  if (geminiKey && geminiKey.trim() !== '') {
    try {
      const jsonString = await callGeminiAPI(prompt, geminiKey.trim())
      return JSON.parse(jsonString) as InsightData
    } catch (err: unknown) {
      console.warn('Falha no Gemini. Tentando fallback para a OpenAI...', err)
    }
  }

  // 2. Se o Gemini falhou, tenta a OpenAI como segunda opção
  if (openAIKey && openAIKey.trim() !== '') {
    try {
      const jsonString = await callOpenAIAPI(prompt, openAIKey.trim())
      return JSON.parse(jsonString) as InsightData
    } catch (err: unknown) {
      console.warn('Falha na OpenAI também. Usando mock simulado.', err)
    }
  }

  // 3. Se nenhuma chave funcionar ou ambas falharem, usa o mock simulado
  return getMockInsight()
}