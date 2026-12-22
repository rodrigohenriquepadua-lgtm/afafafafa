import asyncio
import edge_tts

TEXT = ("Davi era um jovem pastor que cuidava das ovelhas de sua família. "
        "Nos campos, ele encontrava tempo para tocar sua harpa e fortalecer sua fé. "
        "Quando chegou o momento de uma grande missão, Davi enfrentou o desafio com coragem, "
        "confiando que não estava sozinho. Mais tarde, foi escolhido para se tornar rei. "
        "Sua história nos lembra que grandes jornadas podem começar em lugares simples.")
VOICE = "pt-BR-AntonioNeural"
async def main():
    await edge_tts.Communicate(TEXT, VOICE, rate="-8%", pitch="-2Hz").save("narracao.mp3")
    print("Narração criada.")
if __name__ == "__main__": asyncio.run(main())
