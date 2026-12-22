import cinehub.RecordedInputs
import static com.kms.katalon.core.checkpoint.CheckpointFactory.findCheckpoint
import static com.kms.katalon.core.testcase.TestCaseFactory.findTestCase
import static com.kms.katalon.core.testdata.TestDataFactory.findTestData
import static com.kms.katalon.core.testobject.ObjectRepository.findTestObject
import static com.kms.katalon.core.testobject.ObjectRepository.findWindowsObject
import com.kms.katalon.core.checkpoint.Checkpoint as Checkpoint
import com.kms.katalon.core.cucumber.keyword.CucumberBuiltinKeywords as CucumberKW
import com.kms.katalon.core.llm.keyword.LlmKeywords as LLM
import com.kms.katalon.core.mobile.keyword.MobileBuiltInKeywords as Mobile
import com.kms.katalon.core.model.FailureHandling as FailureHandling
import com.kms.katalon.core.testcase.TestCase as TestCase
import com.kms.katalon.core.testdata.TestData as TestData
import com.kms.katalon.core.testng.keyword.TestNGBuiltinKeywords as TestNGKW
import com.kms.katalon.core.testobject.TestObject as TestObject
import com.kms.katalon.core.webservice.keyword.WSBuiltInKeywords as WS
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI
import com.kms.katalon.core.windows.keyword.WindowsBuiltinKeywords as Windows
import internal.GlobalVariable as GlobalVariable
import org.openqa.selenium.Keys as Keys

try {
    def registrationEmail = RecordedInputs.newRegistrationEmail()

    WebUI.openBrowser(RecordedInputs.baseUrl())

    WebUI.maximizeWindow()

    WebUI.click(findTestObject('myObject/Page_CineHub_Test/LinkDangNhap'))

    WebUI.click(findTestObject('Object_For_UC01/Page_CineHub/Link_DangKy'))

    WebUI.click(findTestObject('Object_For_UC01/Page_CineHub/Input_HoVaTen'))

    WebUI.setText(findTestObject('Object_For_UC01/Page_CineHub/Input_HoVaTen'), 'Doan Jimmy')

    WebUI.click(findTestObject('Object_For_UC01/Page_CineHub/Input_EmailDangKy'))

    WebUI.setText(findTestObject('Object_For_UC01/Page_CineHub/Input_EmailDangKy'), registrationEmail)

    WebUI.click(findTestObject('Object_For_UC01/Page_CineHub/Input_SoDienThoai'))

    WebUI.setText(findTestObject('Object_For_UC01/Page_CineHub/Input_SoDienThoai'), '0161220060')

    WebUI.click(findTestObject('Object_For_UC01/Page_CineHub/Input_MatKhauDangKy'))

    WebUI.setMaskedText(findTestObject('Object_For_UC01/Page_CineHub/Input_MatKhauDangKy'), RecordedInputs.required('CINEHUB_REGISTRATION_PASSWORD_ENCRYPTED'))

    WebUI.click(findTestObject('Object_For_UC01/Page_CineHub/Input_XacNhanMatKhau'))

    WebUI.setMaskedText(findTestObject('Object_For_UC01/Page_CineHub/Input_XacNhanMatKhau'), RecordedInputs.required('CINEHUB_MISMATCH_PASSWORD_ENCRYPTED'))

    WebUI.click(findTestObject('Object_For_UC01/Page_CineHub/Button_DangKy'))

    WebUI.delay(2)

    WebUI.verifyElementVisible(findTestObject('Object_For_UC01/Page_CineHub/XacNhan/XacNhanMatLKhauKhongTrung'))

    WebUI.verifyElementText(findTestObject('Object_For_UC01/Page_CineHub/XacNhan/XacNhanMatLKhauKhongTrung'), '(!) Mật khẩu xác nhận không khớp.')

    WebUI.verifyEqual(WebUI.getUrl(), RecordedInputs.baseUrl() + '/register')

    WebUI.delay(2)

    WebUI.takeScreenshot()

    WebUI.delay(3)


} finally {
    WebUI.closeBrowser()
}
